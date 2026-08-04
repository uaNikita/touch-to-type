// the bootstrap, and the one file node still runs itself — everything else the request touches
// lives in app.mts and goes through vite. what is left here is what cannot: the http server the
// hmr websocket and socket.io both attach to, the static assets, and the choice between vite and
// the built bundle.

import path from 'node:path';

import express from 'express';
import favicon from 'serve-favicon';

import getConfig from './config.mts';
import { app, server } from './server.mts';

// sockets rather than routes, so it mounts itself on import and exports nothing. it stays out
// of app.mts because it needs the http server above, which exists only once and only here
import './controllers/modes/race/index.mts';

import type { app as appHandler } from './app.mts';

type ServerApp = { app: typeof appHandler };

// serving the built bundle and picking a config file are separate concerns: NODE_ENV drives the
// config package, which on production.cjs expects heroku's env vars, so SERVE_BUILD exists to
// run the real bundle locally against the dev config
const serveBuild = process.env.SERVE_BUILD === '1' || process.env.NODE_ENV === 'production';

const buildDirectory = path.join(import.meta.dirname, '../build');

const start = async () => {
  app.use(favicon(path.join(import.meta.dirname, '../public/favicon.png')));

  if (serveBuild) {
    // every asset name carries a content hash, so it can be cached for as long as the
    // browser likes; everything else copied out of public/ cannot
    app.use('/assets', express.static(path.join(buildDirectory, 'client/assets'), {
      immutable: true,
      maxAge: '1y',
    }));

    app.use(express.static(path.join(buildDirectory, 'client'), { maxAge: '1h' }));

    // the bundle only exists after a build, and the specifier is kept out of a literal on
    // purpose — a static one would pull build/server/index.js into the tsc program and
    // typecheck would then fail on a clean clone
    const bundlePath = '../build/server/index.js';
    const { app: builtApp } = await import(bundlePath) as ServerApp;

    app.use(builtApp);
  }
  else {
    const { createServer } = await import('vite');

    const vite = await createServer({
      appType: 'custom',
      server: {
        middlewareMode: true,
        // without this vite opens its own websocket on port 24678
        ws: { server },
      },
    });

    // serves source modules and everything under public/, and passes the rest on
    app.use(vite.middlewares);

    // vite caches the module graph and invalidates it when a file changes, so every request
    // after an edit picks the new one up without a restart — of app.mts as much as of any
    // component, since both are on this side of vite now
    app.use(async (req, res, next) => {
      try {
        const { app: devApp } = await vite.ssrLoadModule('/server/app.mts') as ServerApp;

        devApp(req, res, next);
      }
      catch (error) {
        // rewrites the bundled line numbers back onto the source files
        vite.ssrFixStacktrace(error as Error);

        next(error);
      }
    });
  }

  server.listen(getConfig('port'));
};

start();
