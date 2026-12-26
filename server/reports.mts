// what a visitor's browser reports back when a page breaks in it: a script that threw
// (app/entry.client.tsx sends those) and anything the content security policy in app.mts
// refused (the browser sends those itself, to the policy's report-uri). both are logged and
// mailed through server/alerts.mts, the way a 500 is.
//
// the two routes are ours and sit outside `authenticate`, since a page breaks for an anonymous
// visitor as readily as for anybody. what they take in is anybody's to send, so every field is
// checked for its type and cut to a length, and every address in it — the stack's included — is
// stripped of its query, which can carry a token

import express from 'express';
import { rateLimit } from 'express-rate-limit';

import { mailBrowserReport } from './alerts.mts';
import log from './utils/log.mts';

// 'hydration' is react redrawing a page whose server markup it could not take over
const KINDS = ['error', 'rejection', 'render', 'hydration'];

// a policy report about an extension's own script or a page it injected into is the
// extension's business, and browsers report plenty of them. CSP level 3 reports any address
// that is not http(s) as its bare scheme, so the colon is optional
const EXTENSION = /^(?:chrome|moz|safari(?:-web)?|ms-browser)-extension(?::|$)|^webkit-masked-url:/;

// an element name the browser saw in the page that no part of this app renders, as
// app/entry.client.tsx lists them
const ELEMENT = /^[a-z][a-z0-9-]{0,40}$/;

const text = (value: unknown, max: number) => (
  typeof value === 'string' && value ? value.slice(0, max) : undefined
);

// every address in a piece of text, without what follows its path. a stack names the page an
// inline script ran in, `/verify?token=…:1:200`, and a message may quote `location.href`. react's
// own link is kept whole: in a production build the arguments in its query are all that tells
// one error of a number from another
const scrub = (value?: string) => value?.replace(
  /(\w+:\/\/[^\s?#)'"]*)[?#][^\s)'"]*/g,
  (whole, address: string) => (address.startsWith('https://react.dev/errors/') ? whole : address),
);

// react's production errors, which are a number and a link and say nothing of where they happened
const REACT = /^\w*Error: Minified React error #\d+/;

// the first place in a stack with a line and a column: where an error was thrown
const FRAME = /\w+:\/\/[^\s()]+:\d+:\d+/;

// one address, cut by hand rather than through URL: an extension's address has no origin and
// would come back as `null/…`. `inline`, `eval` and the like are not addresses and come back as
// they are
const bare = (value: unknown) => text(value, 500)?.split(/[?#]/)[0].slice(0, 300);

const pathOf = (value: unknown) => {
  const uri = text(value, 500);

  try {
    return uri ? new URL(uri).pathname.slice(0, 300) : undefined;
  }
  catch {
    return undefined;
  }
};

const fieldsOf = (body: unknown) => (
  body && typeof body === 'object' ? body as Record<string, unknown> : {}
);

export const browserError = (body: unknown, userAgent?: string) => {
  const { kind, message, stack, page, foreign } = fieldsOf(body);

  if (typeof kind !== 'string' || !KINDS.includes(kind) || !text(message, 1)
    || typeof page !== 'string' || !page.startsWith('/')) {
    return undefined;
  }

  // `error` rather than `message`, which is the log line's own field and would be written over.
  // the stack is kept short: each report is a log line, and the log is 30 MB in all
  return {
    kind,
    error: scrub(text(message, 500))!,
    page: page.split(/[?#]/)[0].slice(0, 300),
    stack: scrub(text(stack, 2000)),
    foreign: Array.isArray(foreign)
      ? foreign.filter(name => typeof name === 'string' && ELEMENT.test(name)).slice(0, 5)
      : [],
    browser: text(userAgent, 300),
  };
};

// the report-uri format, which every browser sends: one object under `csp-report`
export const policyViolation = (body: unknown, userAgent?: string) => {
  const report = fieldsOf(fieldsOf(body)['csp-report']);
  const directive = text(report['effective-directive'] ?? report['violated-directive'], 100);
  const raw = text(report['blocked-uri'], 500) ?? 'inline';
  const source = text(report['source-file'], 500);

  if (!directive || EXTENSION.test(raw) || (source && EXTENSION.test(source))) {
    return undefined;
  }

  return {
    directive,
    blocked: bare(raw)!,
    page: pathOf(report['document-uri']),
    source: bare(source),
    line: typeof report['line-number'] === 'number' ? report['line-number'] : undefined,
    sample: scrub(text(report['script-sample'], 100)),
    browser: text(userAgent, 300),
  };
};

// one ceiling for the whole site rather than one per sender: a page sends five at most, and sixty
// lines a minute take hours to turn over the log a 500's mail points into. what it costs is real
// reports refused while somebody floods it, which a ceiling per address would not stop either —
// it would only take working out an address that a proxy lets a client write
const limited = rateLimit({
  windowMs: 60_000,
  limit: 60,
  keyGenerator: () => 'site',
  standardHeaders: false,
  legacyHeaders: false,

  // nothing reads the answer: the browser sent its report and moved on
  handler: (_request, response) => {
    response.status(429).end();
  },

  // its checks are all about reading a client's address, which this does not do
  validate: false,
});

const reports = express.Router();

reports.post('/api/client-error', limited, (req, res) => {
  const report = browserError(req.body, req.get('user-agent'));

  if (!report) {
    res.status(400).end();

    return;
  }

  log.warn('browser error', report);

  // a password manager or a grammar checker puts elements of its own into a form, and a redrawn
  // page is the price react pays for them rather than a bug of ours: written down, never mailed
  if (!report.foreign.length) {
    // a problem is its message and where it was thrown, so two bugs that share a message are two
    // and one bug on every page is one. a react error is thrown inside react whatever went wrong,
    // and without a stack there is no place: the page stands in for both
    const where = REACT.test(report.error) ? undefined : report.stack?.match(FRAME)?.[0];

    mailBrowserReport({
      key: `${report.kind} ${report.error} ${where ?? report.page}`,
      subject: `browser ${report.kind} on ${report.page}: ${report.error.slice(0, 80)}`,
      lines: [
        report.error,
        '',
        `page: ${report.page}`,
        `caught as: ${report.kind}`,
        `browser: ${report.browser ?? 'unknown'}`,
        ...report.stack ? ['', report.stack] : [],
      ],
    });
  }

  res.status(204).end();
});

// a browser sends these under its own content type, which the json parser in app.mts skips
reports.post(
  '/api/csp-report',
  limited,
  express.json({ type: 'application/csp-report' }),
  (req, res) => {
    const report = policyViolation(req.body, req.get('user-agent'));

    if (report) {
      log.warn('content security policy refused', report);

      mailBrowserReport({
        key: `policy ${report.directive} ${report.blocked}`,
        subject: `${report.directive} refused ${report.blocked} on ${report.page ?? 'a page'}`,
        lines: [
          `The content security policy refused ${report.blocked} under ${report.directive}.`,
          '',
          `page: ${report.page ?? 'unknown'}`,
          ...report.source ? [`from: ${report.source}${report.line ? `:${report.line}` : ''}`] : [],
          ...report.sample ? [`sample: ${report.sample}`] : [],
          `browser: ${report.browser ?? 'unknown'}`,
        ],
      });
    }

    res.status(204).end();
  },
);

export default reports;
