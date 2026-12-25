// the bootstrap, and the one file node still runs itself — everything else the request touches
// lives in app.mts and goes through vite. what is left here is what cannot: the http server the
// hmr websocket and socket.io both attach to, the static assets, the choice between vite and
// the built bundle, and the process's own lifecycle.

import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';

import express from 'express';

import getConfig from './config.mts';
import { closeDatabase } from './database.mts';
import { app, server } from './server.mts';
import log, { errorFields } from './utils/log.mts';

// sockets rather than routes, so it mounts itself on import and exports nothing. it stays out
// of app.mts because it needs the http server above, which exists only once and only here
import './controllers/modes/race/index.mts';

// the same namespace those sockets are attached to, reached here only to hang up on its
// clients when the process is going away — server.close() waits for open connections, and a
// websocket never closes on its own
import racesNamespace from './controllers/modes/race/namespace.mts';

import type { app as appHandler } from './app.mts';

type ServerApp = { app: typeof appHandler };

// serving the built bundle and picking a config file are separate concerns: NODE_ENV drives the
// config package, which on production.cjs expects the deployment's env vars, so SERVE_BUILD
// exists to run the real bundle locally against the dev config
const serveBuild = process.env.SERVE_BUILD === '1' || process.env.NODE_ENV === 'production';

const buildDirectory = path.join(import.meta.dirname, '../build');

// how long a shutdown gets before the process stops being polite. every container runtime
// sends SIGTERM and then SIGKILLs after its own grace period, so this only has to be shorter
// than the shortest of those
const SHUTDOWN_TIMEOUT = 10_000;

// whatever the chosen mode opened and has to close again — vite's dev server, and nothing in
// the built one
const closers: (() => Promise<unknown> | unknown)[] = [];

// milliseconds since the process began, on every start-up line. the gap before "vite ready" is
// the one worth seeing: nothing listens until then, so a slow one is a browser saying the site
// cannot be reached rather than a slow page
const uptime = () => Math.round(process.uptime() * 1000);

const start = async () => {
  log.info('starting', { ms: uptime(), mode: serveBuild ? 'build' : 'vite' });

  // better-auth limits sign-ins by address, and behind a proxy it can only work one out if it
  // is told how — see `advanced.ipAddress` in server/auth.mts for what the fallback costs.
  // said here rather than there because auth.mts is constructed once per module graph and this
  // is the process, and said at start-up rather than on the request that first needs it
  if (process.env.NODE_ENV === 'production') {
    const { header, trustedProxies } = getConfig('clientIp');

    if (!header && !trustedProxies.length) {
      log.warn('no client ip configured: sign-ins are rate-limited in one bucket for everybody. set CLIENT_IP_HEADER or TRUSTED_PROXIES');
    }

    // GDPR wants whoever is responsible for the data named on /privacy, and the page leaves
    // the section out rather than inventing one — so an open site with neither set says so
    const { name, address } = getConfig('controller');

    if (getConfig('allowIndexing') && !(name && address)) {
      log.warn('the site is open to crawlers but /privacy names nobody. set CONTROLLER_NAME and CONTROLLER_ADDRESS');
    }
  }

  // what a crawler or an old browser asks for without reading the page. cached like the rest of
  // public/: the name carries no hash, so a long cache keeps a new drawing from showing at all
  app.get('/favicon.ico', (_req, res) => {
    res.sendFile(path.join(import.meta.dirname, '../public/favicon.png'), { maxAge: '1h' });
  });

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
    const { createLogger, createServer } = await import('vite');

    const viteLogger = createLogger();

    const vite = await createServer({
      appType: 'custom',
      server: {
        middlewareMode: true,
        // without this vite opens its own websocket on port 24678
        ws: { server },
      },
      // vite's own lines are the ones that explain a slow start — "re-optimizing dependencies"
      // above all — and it prints them bare and coloured. routed through log.mts they get a
      // timestamp and the same shape as everything else, which is what makes the two readable
      // together. the rest of the logger is spread in as vite wrote it
      customLogger: {
        ...viteLogger,
        info: message => log.info(stripVTControlCharacters(message), { ms: uptime(), from: 'vite' }),
        warn: message => log.warn(stripVTControlCharacters(message), { ms: uptime(), from: 'vite' }),
        error: message => log.error(stripVTControlCharacters(message), { ms: uptime(), from: 'vite' }),
      },
    });

    log.info('vite ready', { ms: uptime() });

    closers.push(() => vite.close());

    // serves source modules and everything under public/, and passes the rest on
    app.use(vite.middlewares);

    // vite caches the module graph and invalidates it when a file changes, so every request
    // after an edit picks the new one up without a restart — of app.mts as much as of any
    // component, since both are on this side of vite now
    // the first request pays for the ssr module graph, and it is seconds rather than
    // milliseconds — worth saying once so a slow first page is not mistaken for a slow app
    let firstRequest = true;

    app.use(async (req, res, next) => {
      try {
        const { app: devApp } = await vite.ssrLoadModule('/server/app.mts') as ServerApp;

        if (firstRequest) {
          firstRequest = false;

          log.info('ssr graph loaded', { ms: uptime() });
        }

        devApp(req, res, next);
      }
      catch (error) {
        // rewrites the bundled line numbers back onto the source files
        vite.ssrFixStacktrace(error as Error);

        next(error);
      }
    });
  }

  const port = getConfig('port');

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);

    server.listen(port, resolve);
  });

  log.info('listening', { ms: uptime(), port, mode: serveBuild ? 'build' : 'vite' });
};

let shuttingDown = false;

// SIGTERM is how every host asks for the process back — a redeploy, a scale-down, a restart —
// and without this the default action kills it mid-request and leaves postgres holding the
// connections. the order is the only part that matters: stop accepting, hang up the websockets
// that would otherwise keep server.close() waiting forever, then let the pool drain
const shutdown = async (signal: string, code = 0) => {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  log.info('shutting down', { signal });

  // unref'd, so waiting on it cannot itself be the reason the process stays alive
  const giveUp = setTimeout(() => {
    log.error('shutdown timed out, exiting anyway', { timeout: SHUTDOWN_TIMEOUT });

    process.exit(1);
  }, SHUTDOWN_TIMEOUT);

  giveUp.unref();

  try {
    racesNamespace.disconnectSockets(true);

    await new Promise<void>((resolve, reject) => {
      server.close(error => (error ? reject(error) : resolve()));

      // keep-alive connections sit idle between requests and would hold the close open for
      // their full timeout; in-flight ones are left to finish
      server.closeIdleConnections();
    });

    for (const close of closers) {
      await close();
    }

    await closeDatabase();

    log.info('shut down cleanly');

    process.exit(code);
  }
  catch (error) {
    log.error('shutdown failed', errorFields(error));

    process.exit(1);
  }
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// node's default for an unhandled rejection is to kill the process, which is too blunt here:
// the throttled saves in store/slices are fire-and-forget, so a failed background write would
// take the whole server down with it. logged loudly instead — this is a bug report, not noise,
// and it should be read as one
process.on('unhandledRejection', reason => {
  log.error('unhandled rejection', errorFields(reason));
});

// an uncaught exception leaves the process in an unknown state, so this one does exit — after
// saying why, which the default handler's bare stack trace on stderr does not do in the same
// format as everything else
process.on('uncaughtException', error => {
  log.error('uncaught exception', errorFields(error));

  // the code is shutdown's to pass on: it exits from inside itself, so a `.finally` here never ran
  // and a crash went down as a clean 0
  void shutdown('uncaughtException', 1);
});

start().catch(error => {
  log.error('failed to start', errorFields(error));

  process.exit(1);
});
