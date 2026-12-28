// how often one account may write through our own api. better-auth limits everything under
// /api/auth itself, and none of that reaches the routes we own.
//
// a library rather than a counter of ours for the store behind it: a second server makes an
// in-process counter wrong, and a redis store is then one option instead of a rewrite

import { rateLimit } from 'express-rate-limit';

import APIError from '../../utils/APIError.mts';

import type { Request } from 'express';
import type { SessionRequest } from '../../types.mts';

const WINDOW_MS = 60_000;

// a ceiling on abuse rather than a budget anybody types against. the busiest a real visitor gets is
// dragging the metronome slider for a solid minute, one write a second, and that is half of this
const MAX = 120;

export default rateLimit({
  windowMs: WINDOW_MS,
  limit: MAX,

  // **by account rather than by address.** every route it guards sits behind `authenticate`, so
  // which address in an `x-forwarded-for` is the visitor's stays a question for auth.mts alone.
  //
  // one window shared by all the writes: what is limited is how much an account can make the
  // database do
  keyGenerator: (request: Request) => (request as SessionRequest).authUser!.id,

  // draft-8 is newer, but it puts a hash of the key in the header: a stable pseudonym per account
  // on every response
  standardHeaders: 'draft-7',
  legacyHeaders: false,

  // through the same handler as every other refusal, so it carries the request id and is logged
  // beside them
  handler: (request, response, next) => next(new APIError({
    message: 'That is more than this app can take in a minute. Give it one and try again',
    status: 429,
  })),

  validate: {
    // both of these are about keying by IP behind a proxy, and the generator above never looks at
    // an address
    trustProxy: false,
    keyGeneratorIpFallback: false,
  },
});
