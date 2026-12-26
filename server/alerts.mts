// mails ALERT_EMAIL when something breaks, so a broken page is news before a visitor writes in:
// a request that ends in a server error, and what a visitor's browser reports back
// (server/reports.mts).
//
// the server half watches the status a response finished with rather than the errors thrown,
// because a loader's or a render's error never reaches server/errors.mts: react-router answers
// it with the error boundary at 500 itself, and logs it on its own.
//
// each problem is mailed once a day, and each of the two sends one mail an hour at most: the
// first report after a quiet hour goes at once, and whatever comes in during the hour after it
// waits for the next mail, which carries the first few whole and names the rest — in the order
// they came. one that was only named is not counted as mailed, so it goes whole the next time it
// comes. a path goes without its query string, which can carry a token

import getConfig from './config.mts';
import sendMail from './utils/sendMail.mts';

import type { RequestHandler } from 'express';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// how many reports a mail carries whole, and how many more it names; past those it only counts
const WHOLE = 5;
const NAMED = 20;

interface Alert {
  subject: string;
  lines: string[];

  // what makes two reports one problem; the subject when it is not given
  key?: string;
}

const host = () => {
  const publicUrl = getConfig('publicUrl');

  return publicUrl ? new URL(publicUrl).host : 'localhost';
};

const stamp = (at: number) => new Date(at).toISOString().replace(/\.\d+Z$/, 'Z');

// `what` names the reports in a subject that covers more than one
const mailer = (what: string) => {
  const mailed = new Map<string, number>();
  const held = new Map<string, Alert & { count: number }>();
  let more = 0;
  let since = 0;
  let sentAt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const flush = () => {
    clearTimeout(timer);
    timer = undefined;

    const reports = [...held.values()];

    if (!reports.length) {
      return;
    }

    const now = Date.now();
    const whole = reports.slice(0, WHOLE);
    const named = reports.slice(WHOLE);
    const total = reports.reduce((sum, { count }) => sum + count, more);

    for (const { key, subject } of whole) {
      mailed.set(key ?? subject, now);
    }

    // sendMail has written the smtp answer down already, and an alert that cannot be sent has
    // nowhere left to go
    sendMail({
      from: getConfig('mail').from,
      to: getConfig('monitoring').alertTo,
      subject: `[${host()}] ${total === 1 ? whole[0].subject : `${what}: ${total} in the last hour`}`,
      text: [
        ...whole.flatMap(({ lines, count }) => [
          ...lines,
          ...count > 1 ? [`(${count} times)`] : [],
          '',
        ]),
        ...named.length || more ? ['Also:'] : [],
        ...named.map(({ subject, count }) => `  ${count} × ${subject}`),
        ...more ? [`  and ${more} more`] : [],
        ...named.length || more ? [''] : [],

        // a time window rather than a grep for the request id: react-router writes a loader's
        // error down without one
        'What the server wrote then:',
        `  docker compose logs app --since ${stamp(since - MINUTE)} --until ${stamp(now + MINUTE)}`,
      ].join('\n'),
    }).catch(() => {});

    held.clear();
    more = 0;
    sentAt = now;
  };

  return (alert: Alert) => {
    if (!getConfig('monitoring').alertTo) {
      return;
    }

    const now = Date.now();
    const id = alert.key ?? alert.subject;

    for (const [seen, at] of mailed) {
      if (now - at >= DAY) {
        mailed.delete(seen);
      }
    }

    if (mailed.has(id)) {
      return;
    }

    const entry = held.get(id);

    if (entry) {
      entry.count += 1;
    }
    else if (held.size < WHOLE + NAMED) {
      since = held.size ? since : now;
      held.set(id, { ...alert, count: 1 });
    }
    else {
      more += 1;
    }

    if (now - sentAt >= HOUR) {
      flush();
    }
    else {
      // unref'd, so a mail still owed never keeps the process from exiting
      timer ??= setTimeout(flush, sentAt + HOUR - now).unref();
    }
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
