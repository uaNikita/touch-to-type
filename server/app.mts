// the express application, and the entry point of the ssr build — `rolldownOptions.input` in
// vite.config.mjs names this file, so `react-router build` emits it as build/server/index.js
// with the route modules bundled in. index.mts, which node runs itself, mounts what it exports.
//
// that split is what keeps one module graph: everything here goes through vite, so a loader can
// import server/queries/ directly and reach the same connection pool the api routers use.

import crypto from 'node:crypto';

import { toNodeHandler } from 'better-auth/node';
import cookieParser from 'cookie-parser';
import express from 'express';

import { createRequestHandler } from '@react-router/express';
import { RouterContextProvider } from 'react-router';

import { auth } from './auth.mts';
import getConfig from './config.mts';
import controllers from './controllers/index.mts';
import setupErrors from './errors.mts';
import hydrateStore from './hydrateStore.mts';
import preloadedState from './loadContext.mts';

const allowIndexing = getConfig('allowIndexing');

// closed for good regardless of the switch: personal pages, a url that carries a
// verification token, and the error page itself
const neverIndexed = /^\/(settings|statistic|options|verify|404)(\/|$)/;

// a proxy or a client may bring its own, and honouring it is what lets one id span a whole
// hop chain. anything unreasonable is replaced rather than logged and echoed, since this value
// ends up in a response header
const idFrom = (incoming?: string) => (
  incoming && /^[\w.-]{1,128}$/.test(incoming) ? incoming : crypto.randomUUID()
);

const app = express();

// anything this will ever be deployed behind terminates tls itself, and without this
// req.secure and req.protocol report the hop rather than the visitor — which would leave
// the anonymous id cookie unmarked on an https site. nothing here reads req.ip, which is
// the other thing the header can lie about
app.set('trust proxy', true);

// first of everything, so that better-auth's own requests carry one too. the id ties the log
// line an error wrote to the response the visitor actually saw — see server/errors.mts, which
// puts it in the body of a 500 as well
app.use((req, res, next) => {
  const requestId = idFrom(req.get('X-Request-Id'));

  res.locals.requestId = requestId;

  res.set('X-Request-Id', requestId);

  next();
});

// **before the body parsers, and that is load-bearing.** better-auth reads the request body
// itself, and its own documentation is explicit that an express.json() ahead of it leaves the
// auth client hanging — a silent stall rather than an error, so nothing points at the cause.
// express 5 needs the wildcard named, hence '*splat' rather than '*'.
app.all('/api/auth/*splat', toNodeHandler(auth));

// express 5 ships body-parser as express.json/express.urlencoded, so the separate
// dependency was one more version to keep in step for no gain
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

// robots.txt only asks a crawler not to fetch the page. this asks it not to index it, which
// is the part that matters when someone else links to it. a 404 anywhere adds the header from
// the route module instead, since only the router knows a path matched nothing
app.use((req, res, next) => {
  if (!allowIndexing || neverIndexed.test(req.path)) {
    res.set('X-Robots-Tag', 'noindex, nofollow');
  }

  next();
});

app.use(controllers);

// everything the api did not answer, which is every page — the route modules own the html,
// /robots.txt and the response status of a url that matches nothing
app.all('/{*splat}', createRequestHandler({
  build: () => import('virtual:react-router/server-build'),

  // the express request is the only place the session cookie, the anonymous-state cookie and
  // the response that mints a new token all exist at once
  getLoadContext: (req, res) => new RouterContextProvider(
    new Map([[preloadedState, () => hydrateStore(req, res)]]),
  ),
}));

// last, so it catches the APIError an api controller handed to next()
setupErrors(app);

export { app };
