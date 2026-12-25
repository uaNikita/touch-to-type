// the express application, and the entry point of the ssr build — `rolldownOptions.input` in
// vite.config.mjs names this file, so `react-router build` emits it as build/server/index.js
// with the route modules bundled in. index.mts, which node runs itself, mounts what it exports.
//
// that split is what keeps one module graph: everything here goes through vite, so a loader can
// import server/queries/ directly and reach the same connection pool the api routers use.

import crypto from 'node:crypto';

import { toNodeHandler } from 'better-auth/node';
import { parseCookie } from 'cookie';
import express from 'express';

import { createRequestHandler } from '@react-router/express';
import { RouterContextProvider } from 'react-router';

import type { RouterContext } from 'react-router';

import { alertOnServerError } from './alerts.mts';
import { auth } from './auth.mts';
import getConfig from './config.mts';
import controllers from './controllers/index.mts';
import setupErrors from './errors.mts';
import health from './health.mts';
import hydrateStore from './hydrateStore.mts';
import { cspNonce, preloadedState } from './loadContext.mts';
import reports from './reports.mts';

import {
  DEFAULT_LOCALE, LOCALES, OFFERED, localeOf,
} from 'utils/locale';

const allowIndexing = getConfig('allowIndexing');

// closed for good regardless of the switch: personal pages, the forms an account is opened
// with (nobody searches for a sign-in form), a url that carries a verification token, and the
// error page itself — in every locale, whose prefix comes first
const prefixes = LOCALES.filter(locale => locale !== DEFAULT_LOCALE).join('|');
const neverIndexed = new RegExp(
  `^/(?:(?:${prefixes})/)?(settings|statistic|options|authorization|race/laps|verify|404)(/|$)`,
);

// the one spelling of a path: lowercase, with no slash at the end. a percent-escape is kept as it
// is, since its hex is the byte's spelling rather than the path's
const canonicalPath = (path: string) => path
  .replace(/%[\da-f]{2}|[^%]+/gi, part => (part.startsWith('%') ? part : part.toLowerCase()))
  .replace(/(.)\/+$/, '$1');

// a proxy or a client may bring its own, and honouring it is what lets one id span a whole
// hop chain. anything unreasonable is replaced rather than logged and echoed, since this value
// ends up in a response header
const idFrom = (incoming?: string) => (
  incoming && /^[\w.-]{1,128}$/.test(incoming) ? incoming : crypto.randomUUID()
);

const app = express();

// anything this will ever be deployed behind terminates tls itself, and without this
// req.secure and req.protocol report the hop rather than the visitor — which would leave
// the anonymous id cookie unmarked on an https site. req.ip is the other thing the header can
// lie about, and only the browser reports' limiter reads it — behind Caddy, which replaces any
// x-forwarded-for a client sends, it is the visitor's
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

// right behind the id, so every response after it is watched and the id is in the mail
app.use(alertOnServerError);

// ahead of better-auth and the body parsers, which a probe every few minutes has no use for
app.get('/health', health);

// **before the body parsers, and that is load-bearing.** better-auth reads the request body
// itself, and its own documentation is explicit that an express.json() ahead of it leaves the
// auth client hanging — a silent stall rather than an error, so nothing points at the cause.
// express 5 needs the wildcard named, hence '*splat' rather than '*'.
app.all('/api/auth/*splat', toNodeHandler(auth));

// express 5 ships body-parser as express.json/express.urlencoded
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// cookie-parser would only add signed cookies on top of this, and nothing here is signed
app.use((req, _res, next) => {
  req.cookies = parseCookie(req.headers.cookie ?? '');
  next();
});

const analytics = Boolean(getConfig('analyticsToken'));

// the race socket's origin, named beside 'self' because older safari does not count a
// websocket to the page's own host as 'self'
const socketOrigin = getConfig('publicUrl').replace(/^http/, 'ws');

// what a page may load and run. the nonce is what lets react-router's inline scripts through —
// the loader data and the module imports it writes into every page — and nothing injected into
// one, which is the attack the policy is for. styles stay 'unsafe-inline': the server markup
// carries style attributes (recharts, the slider, the hands over the board), no nonce reaches an
// attribute, and a style is not a script. the beacon is the one script from elsewhere, and only
// where /privacy describes it
const policy = (nonce: string) => [
  'default-src \'self\'',
  `script-src 'self' 'nonce-${nonce}'${analytics ? ' https://static.cloudflareinsights.com' : ''}`,
  'style-src \'self\' \'unsafe-inline\'',
  ['connect-src \'self\'', socketOrigin, analytics && 'https://cloudflareinsights.com']
    .filter(Boolean).join(' '),
  'object-src \'none\'',
  'base-uri \'none\'',
  'form-action \'self\'',
  'frame-ancestors \'none\'',
  'report-uri /api/csp-report',
].join('; ');

// the headers every response carries whatever answers it, and the reason each is here rather
// than left to a `helmet` dependency: there are five of them and each one is a decision.
app.use((req, res, next) => {
  // a stylesheet served as text/plain is a stylesheet a browser may decide is a script
  res.set('X-Content-Type-Options', 'nosniff');

  // nothing here belongs in a frame, and the two headers are the same statement to browsers
  // eight years apart. a typing surface inside somebody else's page is clickjacking with extra
  // steps: every keystroke goes to a drill the visitor cannot see. the policy below says it too
  res.set('X-Frame-Options', 'DENY');

  // the built app only: in development vite writes inline scripts and styles of its own, with
  // no nonce on them. a fresh nonce per response, since a guessable one allows anything
  if (import.meta.env.PROD) {
    const nonce = crypto.randomBytes(16).toString('base64');

    res.locals.cspNonce = nonce;
    res.set('Content-Security-Policy', policy(nonce));
  }
  else {
    res.set('Content-Security-Policy', 'frame-ancestors \'none\'');
  }

  // the path is on no referrer that leaves the origin. /verify carries a token in its query
  // and the personal pages are personal — an outbound link from either should not name them
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');

  // and only over the connection that proves it can be honoured. set on plain http it would be
  // a promise the deployment may not be able to keep, which is a site nobody can reach
  if (req.secure) {
    res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  next();
});

// robots.txt only asks a crawler not to fetch the page. this asks it not to index it, which
// is the part that matters when someone else links to it. a 404 needs nothing on top, since a
// crawler does not index an error response. and a locale the site does not offer yet is closed
// whole: its pages are still the english ones
app.use((req, res, next) => {
  if (!allowIndexing || neverIndexed.test(req.path) || !OFFERED.includes(localeOf(req.path))) {
    res.set('X-Robots-Tag', 'noindex, nofollow');
  }

  next();
});

app.use(reports);
app.use(controllers);

// one address per page. the router matches regardless of case and of a slash at the end, so
// /Practice and /practice/ each answered 200 with a canonical naming itself — a second copy for
// a search engine to split the page with. here rather than ahead of the api, which ends in a
// 404 of its own, so nothing but a page reaches it. a path opening on two slashes is left
// alone: redirected, `//host` would be a link off the site
app.use((req, res, next) => {
  const path = canonicalPath(req.path);
  const movable = ['GET', 'HEAD'].includes(req.method) && !/^\/[/\\]/.test(req.path);

  if (movable && path !== req.path) {
    const query = req.originalUrl.indexOf('?');

    res.redirect(301, path + (query === -1 ? '' : req.originalUrl.slice(query)));
  }
  else {
    next();
  }
});

// everything the api did not answer, which is every page — the route modules own the html,
// /robots.txt and the response status of a url that matches nothing
app.all('/{*splat}', createRequestHandler({
  build: () => import('virtual:react-router/server-build'),

  // the express request is the only place the session cookie, the anonymous-state cookie and
  // the response that mints a new token all exist at once
  getLoadContext: (req, res) => new RouterContextProvider(new Map<RouterContext, unknown>([
    [preloadedState, () => hydrateStore(req, res)],
    [cspNonce, res.locals.cspNonce ?? ''],
  ])),
}));

// last, so it catches the APIError an api controller handed to next()
setupErrors(app);

export { app };
