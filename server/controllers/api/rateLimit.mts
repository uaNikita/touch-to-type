// how often one account may write through our own api.
//
// better-auth rate-limits everything under /api/auth itself — three sign-ins per ten seconds,
// three password resets per minute, a hundred of anything else — and none of that reaches the
// four routes we own. this is those.
//
// **it counts by account rather than by address**, which is the whole reason it is this short:
// every route it guards sits behind `authenticate`, so there is a session id to key on and
// nothing here has to work out which of the addresses in an `x-forwarded-for` is the visitor.
// that question is a real one — it is what decides whether better-auth's own limiter can tell
// two people apart — and it belongs in one place rather than two.

import { status as httpStatus } from 'http-status';

import APIError from '../../utils/APIError.mts';

import type { SessionHandler } from '../../types.mts';

const WINDOW_MS = 60_000;

// generous on purpose: this is a ceiling on abuse rather than a budget anybody types against.
// a finished lesson or passage is one write a minute, and the settings save is throttled to one
// a second — so dragging the metronome slider for a solid minute is the busiest a real visitor
// gets, and it still leaves half of this unused. a script wants thousands
const MAX = 120;

// one window per account, and the writes share it: what is being limited is how much one
// account can make the database do, not how often it may touch a particular route
interface Window {
  count: number;
  startedAt: number;
}

const windows = new Map<string, Window>();

// swept when the map grows rather than on a timer. a timer would be one more thing with a
// lifecycle to reason about, and in development vite re-evaluates this module on every edit —
// which would leave the old one running. an expired entry is also rewritten in place below, so
// this only ever collects accounts that stopped writing
const SWEEP_ABOVE = 5_000;

const sweep = (now: number) => {
  windows.forEach((window, key) => {
    if (now - window.startedAt > WINDOW_MS) {
      windows.delete(key);
    }
  });
};

// it lives in the process, so a restart forgets it and a second server would keep its own
// count — the same shape as the race store, and honest for as long as there is one of each.
// what it is for is a script hammering an endpoint, and that survives neither
const rateLimit: SessionHandler = (req, res, next) => {
  const now = Date.now();

  if (windows.size > SWEEP_ABOVE) {
    sweep(now);
  }

  const key = req.authUser!.id;
  const window = windows.get(key);

  if (!window || now - window.startedAt > WINDOW_MS) {
    windows.set(key, { count: 1, startedAt: now });

    next();

    return;
  }

  window.count += 1;

  if (window.count <= MAX) {
    next();

    return;
  }

  // how long the window has left, which is what a client should wait rather than retry against
  res.set('Retry-After', String(Math.ceil((WINDOW_MS - (now - window.startedAt)) / 1000)));

  next(new APIError({
    message: 'That is more than this app can take in a minute. Give it one and try again',
    status: httpStatus.TOO_MANY_REQUESTS,
  }));
};

export default rateLimit;
