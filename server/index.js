const _ = require('lodash');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const favicon = require('serve-favicon');
const mongoose = require('mongoose');
const LZString = require('lz-string');
const Immutable = require('immutable');
const { renderToString } = require('react-dom/server');

const { createStore, applyMiddleware } = require('redux');
const thunk = require('redux-thunk').default;

process.env.NODE_CONFIG_DIR = path.join(__dirname, 'config');
const config = require('config');

// serving the built bundle and picking a config file are separate concerns:
// NODE_ENV drives the config package, which on production.js expects heroku's env
// vars, so SERVE_BUILD exists to run the real bundle locally against the dev config
const serveBuild = process.env.SERVE_BUILD === '1' || process.env.NODE_ENV === 'production';

// without a build, server/entry.jsx is loaded through vite instead, which means no
// build step in development and edits showing up on the next request
const bundle = serveBuild ? require('../dist/compiledServer') : null;

mongoose.Promise = global.Promise;

const mongoURI = (() => {
  const {
    username,
    password,
    host,
    port,
    name,
  } = config.get('database');

  let credentials = '';

  if (username && password) {
    credentials = `${encodeURIComponent(username)}:${encodeURIComponent(password)}@`;
  }

  return `mongodb://${credentials}${host}:${port}/${name}`;
})();

mongoose.connect(mongoURI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

mongoose.set('useCreateIndex', true);

mongoose.connection.on('error', () => {
  throw new Error(`unable to connect to database: ${mongoURI}`);
});

const { app, server } = require('./server');

const setupPassport = require('./passport');
const controllers = require('./controllers');
const setupErrors = require('./errors');

const allowIndexing = config.get('allowIndexing');
const publicUrl = config.get('publicUrl');

const escapeAttribute = value => value.replace(/[<>"&]/g, char => `&#${char.charCodeAt(0)};`);

// canonical and og:url are absolute, so they are built here rather than in the tree:
// the public origin is a deployment fact the client bundle never needs, and keeping
// it out means hydration has nothing to disagree about. per-route title, description
// and the og content tags come from Blocks/Meta instead
const absoluteTags = path => {
  if (!publicUrl) {
    return '';
  }

  const href = escapeAttribute(publicUrl + path);

  return `<link rel="canonical" href="${href}">
    <meta property="og:url" content="${href}">`;
};

// closed for good regardless of the switch: personal pages, a url that carries a
// verification token, and the error page itself
const neverIndexed = /^\/(settings|statistic|options|verify|404)(\/|$)/;

// react 19 hoists <title>, <meta> and <link> to the very front of what renderToString
// returns, ahead of the app's own markup. the shell drops that string into #root, so
// they are lifted back out into <head> here — which is what a helmet library would
// otherwise be carried for
const hoistable = /^(?:<title\b[^>]*>[\s\S]*?<\/title>|<meta\b[^>]*>|<link\b[^>]*>)+/;

const splitHead = markup => {
  const [head = ''] = markup.match(hoistable) || [];

  return { head, body: markup.slice(head.length) };
};

const ENTRY = 'client/entry.jsx';
const manifestPath = path.join(__dirname, '../dist/.vite/manifest.json');

const readAssetTags = () => {
  let manifest;

  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  }
  catch {
    throw new Error(`unable to read ${manifestPath} — run "npm run build" first`);
  }

  const visited = new Set();
  const stylesheets = [];

  // the entry chunk pulls in vendor and runtime chunks; walking imports before
  // collecting a chunk's own css keeps dependency stylesheets ahead of app ones
  const walk = key => {
    if (visited.has(key)) {
      return;
    }

    visited.add(key);

    const chunk = _.get(manifest, [key], {});

    _.forEach(chunk.imports, walk);

    stylesheets.push(...(chunk.css || []));
  };

  walk(ENTRY);

  const preloaded = [...visited]
    .filter(key => key !== ENTRY)
    .map(key => manifest[key].file);

  return {
    styles: stylesheets
      .map(file => `<link href="/${file}" rel="stylesheet" />`)
      .join('\n'),

    // vite emits esm, so the entry needs a module tag and its imports a preload
    scripts: [
      ...preloaded.map(file => `<link rel="modulepreload" href="/${file}" />`),
      `<script type="module" src="/${manifest[ENTRY].file}"></script>`,
    ].join('\n'),
  };
};

// filenames only change on rebuild, and a rebuild restarts node --watch
const getAssetTags = _.memoize(() => readAssetTags());

// in development vite serves the entry from source and transformIndexHtml adds its
// own client and the react-refresh preamble; stylesheets arrive over hmr, not as links
const devAssetTags = {
  styles: '',
  scripts: `<script type="module" src="/${ENTRY}"></script>`,
};

const render = async (req, res, loadEntry) => {
  const {
    app: renderApp,
    reducer,
    setFetchState,
    init,
    getData,
    defaults,
    defaultsWhichCanBeOverwrittenByLS,
  } = await loadEntry();

  const {
    tt_access: accessCookie,
    tt_refresh: refreshCookie,
    tt_anonymous: anonymousCookie,
    tt_temp: tempCookie,
    tt_ls: lsCookie,
  } = req.cookies;

  // read info from tt_temp cookie and add it to store
  let stateFromCookie = {};
  const objectsToMerge = [{}, defaults];

  if (tempCookie) {
    stateFromCookie = LZString.decompressFromEncodedURIComponent(tempCookie);

    stateFromCookie = JSON.parse(stateFromCookie);

    objectsToMerge.push(stateFromCookie);
  }

  if (!lsCookie) {
    objectsToMerge.push(defaultsWhichCanBeOverwrittenByLS);
  }

  // if value is array then replace array with new
  const mergedState = _.mergeWith(...objectsToMerge, (objValue, srcValue) => {
    let result;

    if (_.isArray(objValue)) {
      result = srcValue;
    }

    return result;
  });

  // create store
  const store = createStore(
    reducer,
    Immutable.fromJS(mergedState),
    applyMiddleware(thunk),
  );
  const { dispatch } = store;

  // get all info for authorized users
  if (refreshCookie) {
    dispatch(setFetchState({
      refreshToken: refreshCookie,
      accessToken: accessCookie,
    }));

    await dispatch(getData({
      responseFromServer: res,
    }))
      .then(({ ok }) => {
        if (!ok) {
          res.clearCookie('tt_refresh');
          res.clearCookie('tt_access');
          res.clearCookie('tt_temp');
        }
      })
      .catch(() => {});
  }
  else {
    let token;

    if (anonymousCookie) {
      token = anonymousCookie;
    }
    else {
      token = crypto.randomBytes(8).toString('hex');

      res.cookie('tt_anonymous', token);
    }

    dispatch(setFetchState({
      anonymousToken: token,
    }));
  }

  // initialize some parts of store, for example syllable lessons
  dispatch(init());

  const context = {};

  const html = renderToString(renderApp(req.url, context, store));

  const { url, statusCode } = context;

  // robots.txt only asks crawlers not to fetch the page. this asks them not to
  // index it, which is the part that matters when someone else links to it
  if (!allowIndexing || statusCode === 404 || neverIndexed.test(req.path)) {
    res.set('X-Robots-Tag', 'noindex, nofollow');
  }

  if (url) {
    res.status(301).set('Location', url);

    res.end();

    return null;
  }

  // NotFound reports itself through the router context, which is the only channel
  // back out of the tree; without it every unknown url would answer 200
  if (statusCode) {
    res.status(statusCode);
  }

  const { head, body } = splitHead(html);

  const { styles, scripts } = serveBuild ? getAssetTags() : devAssetTags;

  // head and body are spelled out because vite's transformIndexHtml injects into
  // them, and in development that is how the hmr client gets onto the page
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <link href="//fonts.googleapis.com/css?family=Open+Sans:400,400i,700,700i&amp;subset=latin-ext" rel="stylesheet">
    ${head}
    <meta property="og:site_name" content="Touch to type">
    <meta property="og:type" content="website">
    <meta name="twitter:card" content="summary">
    ${absoluteTags(req.path)}
    ${styles}
  </head>
  <body>
    <script>
      // WARNING: See the following for security issues around embedding JSON in HTML:
      // http://redux.js.org/docs/recipes/ServerRendering.html#security-considerations
      window.PRELOADED_STATE = ${JSON.stringify(store.getState()).replace(/</g, '\\u003c')}
    </script>
    ${scripts}
    <div id="root" class="layout">${body}</div>
  </body>
</html>`;
};

const start = async () => {
  let vite = null;
  let loadEntry;

  // express 5 ships body-parser as express.json/express.urlencoded, so the separate
  // dependency was one more version to keep in step for no gain
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  app.use(cookieParser());
  app.use(favicon(path.join(__dirname, '../public/favicon.png')));

  // ahead of express.static and of vite, either of which would otherwise answer
  // with a file out of public/ and win. one source of truth, driven by the config
  app.get('/robots.txt', (req, res) => {
    res.type('text/plain').send(allowIndexing
      ? 'User-agent: *\nAllow: /\n'
      : 'User-agent: *\nDisallow: /\n');
  });

  if (serveBuild) {
    app.use(express.static(path.join(__dirname, '../dist')));

    loadEntry = () => bundle;
  }
  else {
    const { createServer } = await import('vite');

    vite = await createServer({
      appType: 'custom',
      server: {
        middlewareMode: true,
        // without this vite opens its own websocket on port 24678
        ws: { server },
      },
    });

    // serves source modules and everything under public/, and passes the rest on
    app.use(vite.middlewares);

    // vite caches this and invalidates it when a file changes, so every request
    // after an edit picks the new module graph up without a restart
    loadEntry = () => vite.ssrLoadModule('/server/entry.jsx');
  }

  setupPassport(app);

  app.use('/', controllers);

  // express 5 parses routes with path-to-regexp 8, where a bare '*' is a syntax error
  // and a named wildcard is required. the braces make it optional, without which the
  // pattern matches every path except '/'
  app.get('/{*splat}', async (req, res, next) => {
    try {
      const page = await render(req, res, loadEntry);

      if (page === null) {
        return;
      }

      res.send(vite ? await vite.transformIndexHtml(req.originalUrl, page) : page);
    }
    catch (error) {
      if (vite) {
        // rewrites the bundled line numbers back onto the source files
        vite.ssrFixStacktrace(error);
      }

      next(error);
    }
  });

  setupErrors(app);

  server.listen(config.get('port'));
};

start();
