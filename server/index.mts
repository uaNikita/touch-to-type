import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { toNodeHandler } from 'better-auth/node';
import cookieParser from 'cookie-parser';
import express from 'express';
import _ from 'lodash';
import LZString from 'lz-string';
import { renderToString } from 'react-dom/server';
import favicon from 'serve-favicon';

// builds the postgres pool and opens the mongo connection as side effects. the mongo half
// has to happen before anything compiles a model, which — imports being hoisted — is a
// matter of sitting first here. auth.mts imports it too, so this line is belt and braces
import './database.mts';

import { auth } from './auth.mts';
import getConfig from './config.mts';
import { getSessionUser } from './controllers/api/authenticate.mts';
import { hydrationPayload } from './controllers/api/user.mts';
import controllers from './controllers/index.mts';
import setupErrors from './errors.mts';
import setupPassport from './passport.mts';
import { app, server } from './server.mts';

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

// serving the built bundle and picking a config file are separate concerns:
// NODE_ENV drives the config package, which on production.js expects heroku's env
// vars, so SERVE_BUILD exists to run the real bundle locally against the dev config
const serveBuild = process.env.SERVE_BUILD === '1' || process.env.NODE_ENV === 'production';

const allowIndexing = getConfig('allowIndexing');
const publicUrl = getConfig('publicUrl');

const escapeAttribute = (value: string) => value.replace(/[<>"&]/g, char => `&#${char.charCodeAt(0)};`);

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
const manifestPath = path.join(import.meta.dirname, '../dist/.vite/manifest.json');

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

  const walk = (key: string) => {
    const chunk = manifest[key];

    if (!chunk || visited.has(key)) {
      return;
    }

    visited.add(key);

    // the entry chunk pulls in vendor and runtime chunks; walking imports before
    // collecting a chunk's own css keeps dependency stylesheets ahead of app ones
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
    tt_anonymous: anonymousCookie,
    tt_temp: tempCookie,
    tt_ls: lsCookie,
  } = req.cookies;

  // the session, read from the request that is already in hand. tt_access and tt_refresh are
  // gone with passport, and so is the http request the old path made to http://localhost:5550
  // to ask itself who the visitor was
  const authUser = await getSessionUser(req.headers);

  // the leading {} keeps the result from being `defaults` itself when nothing else
  // is merged over it — the store must never alias the module-level constant
  const objectsToMerge: [Partial<StoreData>, ...object[]] = [{}, defaults];

  // read info from tt_temp cookie and add it to store
  if (tempCookie) {
    const stateFromCookie = LZString.decompressFromEncodedURIComponent(tempCookie);

    // a cookie that did not come out of tempCookie.ts decompresses to null, and a
    // visitor should get the default state rather than a 500
    if (stateFromCookie) {
      objectsToMerge.push(JSON.parse(stateFromCookie));
    }
  }

  if (!lsCookie) {
    objectsToMerge.push(defaultsWhichCanBeOverwrittenByLS);
  }

  // a store of its own per request, never a module-level one — two visitors rendering
  // at the same time must not see each other's state
  const store = createAppStore(mergeState(...objectsToMerge));

  // the actions sit on the state object beside the data and keep their identity for
  // the store's whole life, so reading them once here is safe
  const { setFetchState, init, setData } = store.getState();

  if (authUser) {
    // the same payload GET /api/user answers with, built here rather than fetched — one
    // database round trip instead of an http request the process makes to itself
    setData(await hydrationPayload(authUser));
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

  // **before the body parsers, and that is load-bearing.** better-auth reads the request
  // body itself, and its own documentation is explicit that an express.json() ahead of it
  // leaves the auth client hanging — a silent stall rather than an error, so nothing points
  // at the cause. express 5 needs the wildcard named, hence '*splat' rather than '*'.
  //
  // it is mounted alongside the old /auth router rather than in place of it: the two use
  // different paths and different cookies, so logins keep working on passport while the
  // client, the ssr hydration and the socket move over one at a time
  app.all('/api/auth/*splat', toNodeHandler(auth));

  // express 5 ships body-parser as express.json/express.urlencoded, so the separate
  // dependency was one more version to keep in step for no gain
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  app.use(cookieParser());
  app.use(favicon(path.join(import.meta.dirname, '../public/favicon.png')));

  // ahead of express.static and of vite, either of which would otherwise answer
  // with a file out of public/ and win. one source of truth, driven by the config
  app.get('/robots.txt', (req, res) => {
    res.type('text/plain').send(allowIndexing
      ? 'User-agent: *\nAllow: /\n'
      : 'User-agent: *\nDisallow: /\n');
  });

  if (serveBuild) {
    app.use(express.static(path.join(import.meta.dirname, '../dist')));

    // the bundle only exists after a build, and the specifier is kept out of a literal
    // on purpose — a static one would pull dist/compiledServer.js into the tsc program
    // and typecheck would then fail on a clean clone
    const bundlePath = '../dist/compiledServer.js';
    const bundle = await import(bundlePath) as ServerEntry;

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
        vite.ssrFixStacktrace(error as Error);
      }

      next(error);
    }
  });

  setupErrors(app);

  server.listen(getConfig('port'));
};

start();
