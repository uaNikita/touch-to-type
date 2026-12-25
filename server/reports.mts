// what a visitor's browser reports back when a page breaks in it: a script that threw
// (app/entry.client.tsx sends those) and anything the content security policy in app.mts
// refused (the browser sends those itself, to the policy's report-uri). both are logged and
// mailed through server/alerts.mts, the way a 500 is.
//
// the two routes are ours and sit outside `authenticate`, since a page breaks for an anonymous
// visitor as readily as for anybody. what they take in is anybody's to send, so every field is
// checked for its type, cut to a length and stripped of a query string, which can carry a token

import express from 'express';
import { rateLimit } from 'express-rate-limit';

import { mailBrowserReport } from './alerts.mts';
import log from './utils/log.mts';

const KINDS = ['error', 'rejection', 'render'];

// a policy report about an extension's own script or a page it injected into is the
// extension's business, and browsers report plenty of them
const EXTENSION = /^(?:chrome|moz|safari(?:-web)?|ms-browser)-extension:|^webkit-masked-url:/;

const text = (value: unknown, max: number) => (
  typeof value === 'string' && value ? value.slice(0, max) : undefined
);

// an address without what follows the path, cut by hand rather than through URL: an extension's
// address has no origin and would come back as `null/…`. `inline`, `eval` and the like are not
// addresses and come back as they are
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
  const { kind, message, stack, page } = fieldsOf(body);

  if (typeof kind !== 'string' || !KINDS.includes(kind) || !text(message, 1)
    || typeof page !== 'string' || !page.startsWith('/')) {
    return undefined;
  }

  // `error` rather than `message`, which is the log line's own field and would be written over
  return {
    kind,
    error: text(message, 500)!,
    page: page.split(/[?#]/)[0].slice(0, 300),
    stack: text(stack, 4000),
    browser: text(userAgent, 300),
  };
};

// the report-uri format, which every browser sends: one object under `csp-report`
export const policyViolation = (body: unknown, userAgent?: string) => {
  const report = fieldsOf(fieldsOf(body)['csp-report']);
  const directive = text(report['effective-directive'] ?? report['violated-directive'], 100);
  const blocked = bare(report['blocked-uri']) ?? 'inline';
  const source = bare(report['source-file']);

  if (!directive || EXTENSION.test(blocked) || (source && EXTENSION.test(source))) {
    return undefined;
  }

  return {
    directive,
    blocked,
    page: pathOf(report['document-uri']),
    source,
    line: typeof report['line-number'] === 'number' ? report['line-number'] : undefined,
    sample: text(report['script-sample'], 100),
    browser: text(userAgent, 300),
  };
};

// a visitor's page sends five at most, so this is a ceiling on somebody filling the log rather
// than on anybody's page. keyed by address, which behind Caddy is the visitor's own: it replaces
// any x-forwarded-for a client sends rather than appending to it
const limiter = rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,

  // nothing reads the answer: the browser sent its report and moved on
  handler: (_request, response) => {
    response.status(429).end();
  },

  // `trust proxy` is on in app.mts for the reason above, which is the case this check warns of
  validate: { trustProxy: false },
});

const reports = express.Router();

reports.post('/api/client-error', limiter, (req, res) => {
  const report = browserError(req.body, req.get('user-agent'));

  if (report) {
    log.warn('browser error', report);

    mailBrowserReport({
      key: `error ${report.error}`,
      subject: `browser error on ${report.page}: ${report.error.slice(0, 80)}`,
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

  res.status(report ? 204 : 400).end();
});

// a browser sends these under its own content type, which the json parser in app.mts skips
reports.post('/api/csp-report', limiter, express.json({ type: 'application/csp-report' }), (req, res) => {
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
});

export default reports;
