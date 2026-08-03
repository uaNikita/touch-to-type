// the better-auth instance. session-based: the cookie carries a reference to a `session`
// row rather than a self-contained token, so revoking a login is a delete and nothing
// signed ever reaches the client bundle.
//
// mounting it is deliberately not done here — see server/index.mts, where the handler has
// to sit ahead of express.json() or the auth client stalls.

import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';

import getConfig from './config.mts';
import db from './database.mts';

// the tables live in server/authSchema.mts and are registered on the drizzle instance in
// server/database.mts, which is where the adapter looks them up
export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: 'pg' }),

  // without this better-auth derives the origin from the incoming request and warns that
  // callbacks and redirects may not follow. publicUrl is empty when PUBLIC_URL is unset in
  // production, and passing undefined then lets better-auth fall back to BETTER_AUTH_URL
  baseURL: getConfig('publicUrl') || undefined,

  // no `secret` here on purpose: better-auth reads BETTER_AUTH_SECRET from the environment,
  // which keeps it out of server/config/default.cjs — that file is committed, and the
  // `secretKey: 'white cat'` already in it is one of the repository's known problems rather
  // than a pattern to follow
  emailAndPassword: {
    enabled: true,
    // our `active` gate maps to requireEmailVerification, and turning it on without an
    // emailVerification.sendVerificationEmail callback would leave signups unable to
    // proceed — both land together when the nodemailer transport is wired up
  },

  user: {
    additionalFields: {
      // ours rather than better-auth's, declared so it accepts and returns the field
      bio: {
        type: 'string',
        required: false,
      },
    },
  },
});

export default auth;
