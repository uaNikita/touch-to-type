// mails ALERT_EMAIL when something breaks, so a broken page is news before a visitor writes in:
// a request that ends in a server error, and what a visitor's browser reports back
// (server/reports.mts).
//
// the server half watches the status a response finished with rather than the errors thrown,
// because a loader's or a render's error never reaches server/errors.mts: react-router answers
// it with the error boundary at 500 itself, and logs it on its own.
//
// at most one mail an hour from each, so an outage is one mail rather than one per request; the
// next says how many came in between. the two count apart so a burst of one cannot hold back
// the other. a path goes without its query string, which can carry a token

import getConfig from './config.mts';
import sendMail from './utils/sendMail.mts';

import type { RequestHandler } from 'express';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

interface Alert {
  subject: string;
  lines: string[];

  // the same report under the same key is mailed once a day and only logged after that: a
  // browser error that comes back on every page view is one mail, not one an hour forever
  key?: string;
}

const host = () => {
  const publicUrl = getConfig('publicUrl');

  return publicUrl ? new URL(publicUrl).host : 'localhost';
};

// `what` names the reports in the line that counts the ones held back
const mailer = (what: string) => {
  let lastSent = 0;
  let unsent = 0;
  const mailed = new Map<string, number>();

  return ({ subject, lines, key }: Alert) => {
    const { alertTo } = getConfig('monitoring');

    if (!alertTo) {
      return;
    }

    const now = Date.now();

    if (key) {
      for (const [seen, at] of mailed) {
        if (now - at >= DAY) {
          mailed.delete(seen);
        }
      }

      if (mailed.has(key)) {
        return;
      }
    }

    if (now - lastSent < HOUR) {
      unsent += 1;

      return;
    }

    const since = unsent;

    lastSent = now;
    unsent = 0;

    if (key) {
      mailed.set(key, now);
    }

    // a time window rather than a grep for the request id: react-router writes a loader's error
    // down without one
    const at = (offset: number) => new Date(now + offset).toISOString().replace(/\.\d+Z$/, 'Z');

    const text = [
      ...lines,
      '',
      'What the server wrote around then:',
      `  docker compose logs app --since ${at(-MINUTE)} --until ${at(MINUTE)}`,
      ...since ? ['', `${since} more ${what} came in since the last of these mails.`] : [],
    ].join('\n');

    // sendMail has written the smtp answer down already, and an alert that cannot be sent has
    // nowhere left to go
    sendMail({
      from: getConfig('mail').from,
      to: alertTo,
      subject: `[${host()}] ${subject}`,
      text,
    }).catch(() => {});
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
          `${method} ${path} answered ${status} at ${new Date().toISOString()} `
          + `(request id ${requestId}).`,
        ],
      });
    }
  });

  next();
};
