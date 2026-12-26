// mails ALERT_EMAIL when something breaks, so a broken page is news before a visitor writes in:
// a request that ends in a server error, and what a visitor's browser reports back
// (server/reports.mts).
//
// the server half watches the status a response finished with rather than the errors thrown,
// because a loader's or a render's error never reaches server/errors.mts: react-router answers
// it with the error boundary at 500 itself, and logs it on its own.
//
// at most one full mail an hour from each, so an outage is one mail rather than one per request.
// what comes in during that hour is held back and named in a summary when the hour is up — by
// name rather than as a count, so a report somebody sends to take the hour cannot hide the real
// ones behind it. a summary is not a full mail: it leaves the hour where it was and marks nothing
// as mailed, so a report it named goes out whole the next time it comes. the two count apart so
// a burst of one cannot hold back the other. a path goes without its query string, which can
// carry a token

import getConfig from './config.mts';
import sendMail from './utils/sendMail.mts';

import type { RequestHandler } from 'express';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// how many different reports one summary names before it only counts the rest
const NAMED = 20;

// how many it keeps to name them from; past that a report is only counted. a path is in a 500's
// subject and nothing limits those, so this is what keeps an hour of them from growing unbounded
const KEPT = 100;

interface Alert {
  subject: string;
  lines: string[];

  // the same report under the same key is mailed once a day and only logged after that: a
  // browser error that comes back on every page view is one mail, not one an hour forever
  key?: string;
}

interface Held {
  subject: string;
  count: number;
  key?: string;
}

const host = () => {
  const publicUrl = getConfig('publicUrl');

  return publicUrl ? new URL(publicUrl).host : 'localhost';
};

const stamp = (at: number) => new Date(at).toISOString().replace(/\.\d+Z$/, 'Z');

// a time window rather than a grep for the request id: react-router writes a loader's error down
// without one
const logsBetween = (from: number, to: number) => [
  'What the server wrote then:',
  `  docker compose logs app --since ${stamp(from)} --until ${stamp(to)}`,
];

const countOf = (entries: Held[]) => entries.reduce((sum, { count }) => sum + count, 0);

// `what` names the reports in the summary's subject
const mailer = (what: string) => {
  let lastSent = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  // by key, or by subject for a report without one
  const held = new Map<string, Held>();
  let uncounted = 0;

  // only what went out whole: a summary names a report without saying what it was
  const mailed = new Map<string, number>();

  const send = (subject: string, text: string[]) => {
    // sendMail has written the smtp answer down already, and an alert that cannot be sent has
    // nowhere left to go
    sendMail({
      from: getConfig('mail').from,
      to: getConfig('monitoring').alertTo,
      subject: `[${host()}] ${subject}`,
      text: text.join('\n'),
    }).catch(() => {});
  };

  // what was held back, the most frequent first: an error many visitors met comes before a
  // report one sender made up
  const summary = () => {
    const entries = [...held.values()].sort((a, b) => b.count - a.count);
    const rest = countOf(entries.slice(NAMED)) + uncounted;

    held.clear();
    uncounted = 0;

    return [
      ...entries.slice(0, NAMED).map(({ subject, count }) => `  ${count} × ${subject}`),
      ...rest ? [`  and ${rest} more`] : [],
    ];
  };

  const flush = () => {
    timer = undefined;

    if (!held.size && !uncounted) {
      return;
    }

    const now = Date.now();
    const count = countOf([...held.values()]) + uncounted;

    send(`${what}: ${count} more in the last hour`, [
      'Held back since the last of these mails, each named once:',
      ...summary(),
      '',
      ...logsBetween(lastSent, now),
    ]);
  };

  return ({ subject, lines, key }: Alert) => {
    if (!getConfig('monitoring').alertTo) {
      return;
    }

    const now = Date.now();

    for (const [seen, at] of mailed) {
      if (now - at >= DAY) {
        mailed.delete(seen);
      }
    }

    if (key && mailed.has(key)) {
      return;
    }

    if (now - lastSent < HOUR) {
      const id = key ?? subject;
      const entry = held.get(id);

      if (entry) {
        entry.count += 1;
      }
      else if (held.size < KEPT) {
        held.set(id, { subject: subject.slice(0, 200), count: 1, key });
      }
      else {
        uncounted += 1;
      }

      // unref'd, so a summary still owed never keeps the process from exiting
      timer ??= setTimeout(flush, lastSent + HOUR - now).unref();

      return;
    }

    // a summary whose timer has not run yet rides along rather than waiting for it
    const owed = held.size || uncounted
      ? ['', 'Also held back since the last of these mails:', ...summary()]
      : [];

    clearTimeout(timer);
    timer = undefined;
    lastSent = now;

    if (key) {
      mailed.set(key, now);
    }

    send(subject, [...lines, ...owed, '', ...logsBetween(now - MINUTE, now + MINUTE)]);
  };
};

const mailServerError = mailer('server errors');

export const mailBrowserReport = mailer('browser reports');

// /health answers 503 on purpose and has its own watcher, which mails about it already
export const alertOnServerError: RequestHandler = (req, res, next) => {
  const { method, path } = req;

  res.on('finish', () => {
    const { statusCode: status, locals: { requestId } } = res;

    if (status >= 500 && path !== '/health') {
      mailServerError({
        subject: `${status} on ${method} ${path}`,
        lines: [
          `${method} ${path} answered ${status} at ${stamp(Date.now())} `
          + `(request id ${requestId}).`,
        ],
      });
    }
  });

  next();
};
