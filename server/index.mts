// the bootstrap, and the one file node runs itself. what is left here is what cannot go through
// vite: the http server the hmr websocket and socket.io attach to, the static assets, the choice
// between vite and the built bundle, and the process's own lifecycle

import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';

import express from 'express';

import config from './config.mts';
import { closeDatabase } from './database.mts';
import { app, server } from './server.mts';
import log, { errorFields } from './utils/log.mts';

// mounts itself on import. not in app.mts, because it needs the http server, which exists only here
import './controllers/modes/race/index.mts';

// only to hang up on its clients at shutdown: server.close() waits for open connections, and a
// websocket never closes on its own
import racesNamespace from './controllers/modes/race/namespace.mts';

import type { app as appHandler } from './app.mts';

type ServerApp = { app: typeof appHandler };

// a production server always serves the built bundle, and SERVE_BUILD is how to run that bundle
// locally with everything else as it is in development
const serveBuild = process.env.SERVE_BUILD === '1' || process.env.NODE_ENV === 'production';

const buildDirectory = path.join(import.meta.dirname, '../build');

// every container runtime sends SIGTERM and then SIGKILLs after a grace period of its own, so this
// has to be shorter than the shortest of those
const SHUTDOWN_TIMEOUT = 10_000;

// whatever the chosen mode opened and has to close again
const closers: (() => Promise<unknown> | unknown)[] = [];

// milliseconds since the process began, on every start-up line. nothing listens before "vite
// ready", so a slow one is a site that cannot be reached rather than a slow page
const uptime = () => Math.round(process.uptime() * 1000);

const start = async () => {
  log.info('starting', { ms: uptime(), mode: serveBuild ? 'build' : 'vite' });

  // better-auth limits sign-ins by address, and behind a proxy it has to be told how to find one:
  // `advanced.ipAddress` in auth.mts says what the fallback costs. said here because that module is
  // constructed once per module graph, and this is the process
  if (process.env.NODE_ENV === 'production') {
    const { header, trustedProxies } = config.clientIp;

    if (!header && !trustedProxies.length) {
      log.warn('no client ip configured: sign-ins are rate-limited in one bucket for everybody. set CLIENT_IP_HEADER or TRUSTED_PROXIES');
    }

    // GDPR wants whoever is responsible for the data named on /privacy, and the page leaves the
    // section out when it has nobody to name
    const { name, address } = config.controller;

    if (config.allowIndexing && !(name && address)) {
      log.warn('the site is open to crawlers but /privacy names nobody. set CONTROLLER_NAME and CONTROLLER_ADDRESS');
    }
  }

  // what a crawler or an old browser asks for without reading the page. a short cache, since the
  // name carries no hash
  app.get('/favicon.ico', (_req, res) => {
    res.sendFile(path.join(import.meta.dirname, '../public/favicon.png'), { maxAge: '1h' });
  });

  if (serveBuild) {
    // an asset's name carries a content hash, so it can be cached for good; everything else out of
    // public/ cannot
    app.use('/assets', express.static(path.join(buildDirectory, 'client/assets'), {
      immutable: true,
      maxAge: '1y',
    }));

    app.use(express.static(path.join(buildDirectory, 'client'), { maxAge: '1h' }));

    // kept out of a literal on purpose: a static specifier would pull build/server/index.js into
    // the tsc program, and typecheck would fail on a clean clone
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
      // vite's own lines are the ones that explain a slow start, "re-optimizing dependencies" above
      // all, so they go through log.mts for a timestamp and the same shape as everything else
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

    // the first request pays for the ssr module graph, which takes seconds: worth saying once, so
    // that a slow first page is not mistaken for a slow app. after an edit every request picks up
    // the new code without a restart, app.mts included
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

  const port = config.port;

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);

    server.listen(port, resolve);
  });

  log.info('listening', { ms: uptime(), port, mode: serveBuild ? 'build' : 'vite' });
};

let shuttingDown = false;

// SIGTERM is how every host asks for the process back, and the default action would kill it
// mid-request and leave postgres holding the connections. the order is what matters: hang up the
// websockets, which would keep server.close() waiting forever, stop accepting, then drain the pool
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

      // idle keep-alive connections would hold the close open for their full timeout; in-flight
      // ones are left to finish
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

// node's default is to kill the process, which is too blunt for one promise nobody awaited. logged
// as an error, because it is a bug and should be read as one
process.on('unhandledRejection', reason => {
  log.error('unhandled rejection', errorFields(reason));
});

// an uncaught exception leaves the process in an unknown state, so this one does exit
process.on('uncaughtException', error => {
  log.error('uncaught exception', errorFields(error));

  // the code is handed to shutdown because it exits from inside itself: a `.finally` here would
  // never run
  void shutdown('uncaughtException', 1);
});

start().catch(error => {
  log.error('failed to start', errorFields(error));

  process.exit(1);
});
