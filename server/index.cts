const _ = require('lodash');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const favicon = require('serve-favicon');
const mongoose = require('mongoose');
const LZString = require('lz-string');
const { renderToString } = require('react-dom/server');

process.env.NODE_CONFIG_DIR = path.join(__dirname, 'config');
const config = require('config');

// serving the built bundle and picking a config file are separate concerns:
// NODE_ENV drives the config package, which on production.js expects heroku's env
// vars, so SERVE_BUILD exists to run the real bundle locally against the dev config
const serveBuild = process.env.SERVE_BUILD === '1' || process.env.NODE_ENV === 'production';

// without a build, server/entry.jsx is loaded through vite instead, which means no
// build step in development and edits showing up on the next request
const bundle = serveBuild ? require('../dist/compiledServer.js') : null;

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

const { app, server } = require('./server.cts');

const setupPassport = require('./passport.cts');
const controllers = require('./controllers/index.cts');
const setupErrors = require('./errors.cts');

import type { Request, Response } from 'express';
import type { ServerResponse } from '../blocks/serverResponse.tsx';
import type { StoreData } from '../store/types.ts';

// server/entry.tsx, reached either through vite's ssrLoadModule or out of the built
// bundle — neither of which hands back a typed module, so the shape is named here
type ServerEntry = typeof import('./entry.tsx');
type LoadEntry = () => ServerEntry | Promise<ServerEntry>;

// one chunk of dist/.vite/manifest.json; only the three fields readAssetTags walks
interface ManifestChunk {
  file: string;
  imports?: string[];
  css?: string[];
}

const allowIndexing = config.get('allowIndexing');
const publicUrl = config.get('publicUrl');

const escapeAttribute = (value: string) => value.replace(/[<>"&]/g, (char: string) => `&#${char.charCodeAt(0)};`);

// canonical and og:url are absolute, so they are built here rather than in the tree:
// the public origin is a deployment fact the client bundle never needs, and keeping
// it out means hydration has nothing to disagree about. per-route title, description
// and the og content tags come from blocks/Meta instead
const absoluteTags = (pathname: string) => {
  if (!publicUrl) {
    return '';
  }

  const href = escapeAttribute(publicUrl + pathname);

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

const splitHead = (markup: string) => {
  const [head = ''] = markup.match(hoistable) || [];

  return { head, body: markup.slice(head.length) };
};

const ENTRY = 'client/entry.tsx';
const manifestPath = path.join(__dirname, '../dist/.vite/manifest.json');

const readAssetTags = () => {
  let manifest: Record<string, ManifestChunk>;

  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  }
  catch {
    throw new Error(`unable to read ${manifestPath} — run "npm run build" first`);
  }

  const visited = new Set<string>();
  const stylesheets: string[] = [];

  // the entry chunk pulls in vendor and runtime chunks; walking imports before
  // collecting a chunk's own css keeps dependency stylesheets ahead of app ones
  const walk = (key: string) => {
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

const render = async (req: Request, res: Response, loadEntry: LoadEntry) => {
  const {
    app: renderApp,
    createAppStore,
    serialize,
    mergeState,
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

  // the leading {} keeps the result from being `defaults` itself when nothing else
  // is merged over it — the store must never alias the module-level constant
  const objectsToMerge: [Partial<StoreData>, ...object[]] = [{}, defaults];

  // read info from tt_temp cookie and add it to store
  if (tempCookie) {
    const stateFromCookie = LZString.decompressFromEncodedURIComponent(tempCookie);

    objectsToMerge.push(JSON.parse(stateFromCookie));
  }

  if (!lsCookie) {
    objectsToMerge.push(defaultsWhichCanBeOverwrittenByLS);
  }

  // a store of its own per request, never a module-level one — two visitors rendering
  // at the same time must not see each other's state
  const store = createAppStore(mergeState(...objectsToMerge));

  // the actions sit on the state object beside the data and keep their identity for
  // the store's whole life, so reading them once here is safe
  const { setFetchState, init, getData } = store.getState();

  // get all info for authorized users
  if (refreshCookie) {
    setFetchState({
      refreshToken: refreshCookie,
      accessToken: accessCookie,
    });

    await getData({
      responseFromServer: res,
    })
      .then(({ ok }: { ok: boolean }) => {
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

    setFetchState({
      anonymousToken: token,
    });
  }

  // initialize some parts of store, for example syllable lessons
  init();

  const context: ServerResponse = {};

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
      window.PRELOADED_STATE = ${JSON.stringify(serialize(store)).replace(/</g, '\\u003c')}
    </script>
    ${scripts}
    <div id="root" class="layout">${body}</div>
  </body>
</html>`;
};

const start = async () => {
  let vite: Awaited<ReturnType<typeof import('vite').createServer>> | null = null;
  let loadEntry: LoadEntry;

  // express 5 ships body-parser as express.json/express.urlencoded, so the separate
  // dependency was one more version to keep in step for no gain
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  app.use(cookieParser());
  app.use(favicon(path.join(__dirname, '../public/favicon.png')));

  // ahead of express.static and of vite, either of which would otherwise answer
  // with a file out of public/ and win. one source of truth, driven by the config
  app.get('/robots.txt', (req: Request, res: Response) => {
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

    const devServer = await createServer({
      appType: 'custom',
      server: {
        middlewareMode: true,
        // without this vite opens its own websocket on port 24678
        ws: { server },
      },
    });

    vite = devServer;

    // serves source modules and everything under public/, and passes the rest on
    app.use(devServer.middlewares);

    // vite caches this and invalidates it when a file changes, so every request
    // after an edit picks the new module graph up without a restart. ssrLoadModule
    // cannot know what it loaded, so the entry's own shape is asserted back on
    loadEntry = () => devServer.ssrLoadModule('/server/entry.tsx') as Promise<ServerEntry>;
  }

  setupPassport(app);

  app.use('/', controllers);

  // express 5 parses routes with path-to-regexp 8, where a bare '*' is a syntax error
  // and a named wildcard is required. the braces make it optional, without which the
  // pattern matches every path except '/'
  app.get('/{*splat}', async (req: Request, res: Response, next: (err?: unknown) => void) => {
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
        vite.ssrFixStacktrace(error as Error);
      }

      next(error);
    }
  });

  setupErrors(app);

  server.listen(config.get('port'));
};

start();
