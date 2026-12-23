// mails ALERT_EMAIL when a request ends in a server error, so a broken page is news before a
// visitor writes in. it watches the status a response finished with rather than the errors
// thrown, because a loader's or a render's error never reaches server/errors.mts: react-router
// answers it with the error boundary at 500 itself, and logs it on its own.
//
// at most one mail an hour, so an outage is one mail rather than one per request; the next says
// how many came in between. the path goes without its query string, which can carry a token

import getConfig from './config.mts';
import sendMail from './utils/sendMail.mts';

import type { RequestHandler } from 'express';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

let lastSent = 0;
let unsent = 0;

interface Failure {
  status: number;
  method: string;
  path: string;
  requestId: string;
}

const host = () => {
  const publicUrl = getConfig('publicUrl');

  return publicUrl ? new URL(publicUrl).host : 'localhost';
};

const report = ({ status, method, path, requestId }: Failure) => {
  const { alertTo } = getConfig('monitoring');

  if (!alertTo) {
    return;
  }

  if (Date.now() - lastSent < HOUR) {
    unsent += 1;

    return;
  }

  const since = unsent;

  lastSent = Date.now();
  unsent = 0;

  // a time window rather than a grep for the request id: react-router writes a loader's error
  // down without one
  const at = (offset: number) => new Date(lastSent + offset).toISOString().replace(/\.\d+Z$/, 'Z');

  const text = [
    `${method} ${path} answered ${status} at ${at(0)} (request id ${requestId}).`,
    '',
    'What the server wrote around then:',
    `  docker compose logs app --since ${at(-MINUTE)} --until ${at(MINUTE)}`,
    ...since ? ['', `${since} more server errors came in since the last of these mails.`] : [],
  ].join('\n');

  // sendMail has written the smtp answer down already, and an alert that cannot be sent has
  // nowhere left to go
  sendMail({
    from: getConfig('mail').from,
    to: alertTo,
    subject: `[${host()}] ${status} on ${method} ${path}`,
    text,
  }).catch(() => {});
};

// /health answers 503 on purpose and has its own watcher, which mails about it already
export const alertOnServerError: RequestHandler = (req, res, next) => {
  const { method, path } = req;

  res.on('finish', () => {
    if (res.statusCode >= 500 && path !== '/health') {
      report({ status: res.statusCode, method, path, requestId: res.locals.requestId });
    }
  });

  next();
};
