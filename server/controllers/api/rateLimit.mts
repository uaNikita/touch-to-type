// how often one account may write through our own api.
//
// better-auth rate-limits everything under /api/auth itself — three sign-ins per ten seconds,
// three password resets per minute, a hundred of anything else — and none of that reaches the
// routes we own. this is those, and it is `express-rate-limit` rather than the forty lines it
// replaced: the counting is the easy half, and what a library is actually for here is the store
// behind it. a second server makes an in-process counter wrong, and swapping in a redis store is
// then a `store:` option instead of a rewrite.

import { rateLimit } from 'express-rate-limit';
import { status as httpStatus } from 'http-status';

import APIError from '../../utils/APIError.mts';

import type { Request } from 'express';
import type { SessionRequest } from '../../types.mts';

const WINDOW_MS = 60_000;

// generous on purpose: this is a ceiling on abuse rather than a budget anybody types against.
// a finished lesson or passage is one write a minute, and the settings save is throttled to one
// a second — so dragging the metronome slider for a solid minute is the busiest a real visitor
// gets, and it still leaves half of this unused. a script wants thousands
const MAX = 120;

export default rateLimit({
  windowMs: WINDOW_MS,
  limit: MAX,

  // **by account rather than by address**, which is what keeps the proxy question out of this
  // file entirely. every route it guards sits behind `authenticate`, so there is a session id to
  // key on — and which of the addresses in an `x-forwarded-for` belongs to the visitor is a
  // question better-auth's own limiter has to answer, in one place, in `auth.mts`.
  //
  // it is also one window shared by the three writes rather than one each: what is being limited
  // is how much an account can make the database do, not how often it may touch a given route
  keyGenerator: (request: Request) => (request as SessionRequest).authUser!.id,

  // draft-7 rather than draft-8, which is newer: draft-8 puts a hash of the key in the header,
  // and a stable pseudonym per account on every response is a thing to have a reason for. the
  // legacy `X-RateLimit-*` pair is off — nothing asks for it
  standardHeaders: 'draft-7',
  legacyHeaders: false,

  // the refusal goes out through the same handler every other one does, so it carries the
  // request id and is logged beside them. `Retry-After` is already set by the time this runs
  handler: (request, response, next) => next(new APIError({
    message: 'That is more than this app can take in a minute. Give it one and try again',
    status: httpStatus.TOO_MANY_REQUESTS,
  })),

  validate: {
    // both of these are about keying by IP behind a proxy, and `app.mts` does set
    // `trust proxy` — but the generator above never looks at an address, so neither applies
    trustProxy: false,
    keyGeneratorIpFallback: false,
  },
});
