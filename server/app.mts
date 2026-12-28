// the express application, and the entry point of the ssr build (`rolldownOptions.input` in
// vite.config.mjs). everything here goes through vite, which keeps one module graph: a loader
// imports server/queries/ directly and reaches the same connection pool the api routers use.
// index.mts, which node runs itself, mounts what this exports

import crypto from 'node:crypto';

import { toNodeHandler } from 'better-auth/node';
import { parseCookie } from 'cookie';
import express from 'express';

import { createRequestHandler } from '@react-router/express';
import { RouterContextProvider } from 'react-router';

import type { RouterContext } from 'react-router';

import { alertOnServerError } from './alerts.mts';
import { auth } from './auth.mts';
import config from './config.mts';
import controllers from './controllers/index.mts';
import setupErrors from './errors.mts';
import health from './health.mts';
import hydrateStore from './hydrateStore.mts';
import { cspNonce, preloadedState } from './loadContext.mts';
import reports from './reports.mts';

import {
  DEFAULT_LOCALE, LOCALES, OFFERED, localeOf,
} from 'utils/locale';

const allowIndexing = config.allowIndexing;

// closed whatever the switch says: personal pages, the forms an account is opened with, a url that
// carries a verification token, and the error page, in every locale
const prefixes = LOCALES.filter(locale => locale !== DEFAULT_LOCALE).join('|');
const neverIndexed = new RegExp(
  `^/(?:(?:${prefixes})/)?(settings|statistic|authorization|race/laps|verify|404)(/|$)`,
);

// the one spelling of a path: lowercase, with no slash at the end. a percent-escape is kept as it
// is, since its hex is the byte's spelling rather than the path's
const canonicalPath = (path: string) => path
  .replace(/%[\da-f]{2}|[^%]+/gi, part => (part.startsWith('%') ? part : part.toLowerCase()))
  .replace(/(.)\/+$/, '$1');

// a proxy's or a client's own id is honoured, so that one id spans the whole hop chain. anything
// unreasonable is replaced, since the value goes out in a response header
const idFrom = (incoming?: string) => (
  incoming && /^[\w.-]{1,128}$/.test(incoming) ? incoming : crypto.randomUUID()
);

const app = express();

// whatever this is deployed behind terminates tls, and without this req.secure reports the hop
// rather than the visitor: the anonymous id cookie would go unmarked on an https site. nothing here
// reads req.ip, the other thing the header can lie about
app.set('trust proxy', true);

// first of everything, so that better-auth's own requests carry one too. it ties the log line an
// error wrote to the response the visitor saw: errors.mts puts it in the body of a 500 as well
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

// **ahead of the body parsers, and that is load-bearing.** better-auth reads the body itself, and
// behind an express.json() the auth client hangs: a silent stall rather than an error. express 5
// needs the wildcard named, hence '*splat'
app.all('/api/auth/*splat', toNodeHandler(auth));

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// cookie-parser would only add signed cookies on top of this, and nothing here is signed
app.use((req, _res, next) => {
  req.cookies = parseCookie(req.headers.cookie ?? '');
  next();
});

const analytics = Boolean(config.analyticsToken);

// the race socket's origin, named beside 'self' because older safari does not count a
// websocket to the page's own host as 'self'
const socketOrigin = config.publicUrl.replace(/^http/, 'ws');

// what a page may load and run. the nonce lets react-router's own inline scripts through, the
// loader data and the module imports, and nothing injected, which is the attack the policy is for.
// styles stay 'unsafe-inline': the server markup carries style attributes (recharts, the slider,
// the hands over the board), and no nonce reaches an attribute. the beacon is the one script from
// elsewhere, and only where /privacy describes it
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

// on every response, whatever answers it. by hand rather than through `helmet`: there are five, and
// each is a decision
app.use((req, res, next) => {
  // a stylesheet served as text/plain is a stylesheet a browser may decide is a script
  res.set('X-Content-Type-Options', 'nosniff');

  // a typing surface inside somebody else's page is clickjacking: every keystroke goes to a drill
  // the visitor cannot see. the policy's frame-ancestors says the same to newer browsers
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

  // /verify carries a token in its query and the personal pages are personal, so a link that leaves
  // the origin names neither
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');

  // only over a connection that proves it can be honoured. promised on plain http, it can be a site
  // nobody can reach
  if (req.secure) {
    res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  next();
});

// robots.txt only asks a crawler not to fetch a page; this asks it not to index one that somebody
// else links to. a locale the site does not offer yet is closed whole, since its pages are still
// the english ones
app.use((req, res, next) => {
  if (!allowIndexing || neverIndexed.test(req.path) || !OFFERED.includes(localeOf(req.path))) {
    res.set('X-Robots-Tag', 'noindex, nofollow');
  }

  next();
});

app.use(reports);
app.use(controllers);

// one address per page: the router matches regardless of case and of a slash at the end, so
// /Practice and /practice/ would each be a second copy for a search engine. after the api, which
// ends in a 404 of its own, so nothing but a page reaches it. a path opening on two slashes is left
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

// everything the api did not answer, which is every page
app.all('/{*splat}', createRequestHandler({
  build: () => import('virtual:react-router/server-build'),

  // the only place the cookies and the response that mints a new token exist at once
  getLoadContext: (req, res) => new RouterContextProvider(new Map<RouterContext, unknown>([
    [preloadedState, () => hydrateStore(req, res)],
    [cspNonce, res.locals.cspNonce ?? ''],
  ])),
}));

// last, so it catches the APIError an api controller handed to next()
setupErrors(app);

export { app };
