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
import emailTemplates from './email-templates/index.mts';
import { createSettings } from './queries/settings.mts';
import sendMail from './utils/sendMail.mts';

const { from } = getConfig('mail');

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

    // what our `users.active` gate was: login is refused until the address is confirmed.
    // it only works alongside the sendVerificationEmail callback below, so the two belong
    // in the same change
    requireEmailVerification: true,

    // replaces restoreAccess, which generated a password server-side and mailed it in plain
    // text — the link now leads to a page where the visitor picks their own, and nothing
    // secret travels by email
    // async rather than a bare arrow because better-auth wants Promise<void> and sendMail
    // resolves with nodemailer's SentMessageInfo
    sendResetPassword: async ({ user, url }) => {
      await sendMail({
        from,
        to: user.email,
        subject: 'Restore access',
        html: emailTemplates.passwordReset({ url }),
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,

    sendVerificationEmail: async ({ user, url }) => {
      await sendMail({
        from,
        to: user.email,
        subject: 'Account registration',
        html: emailTemplates.emailVerification({ url }),
      });
    },
  },

  // the settings row belongs to the account, so it is created with it. without this the
  // first authenticated read creates it, which makes GET /api/user — and therefore a plain
  // page render — perform an insert. queries/settings keeps a fallback for accounts that
  // predate this hook
  databaseHooks: {
    user: {
      create: {
        after: async created => {
          await createSettings(created.id);
        },
      },
    },
  },

  user: {
    // off by default. /settings/account offers it, and the schema's cascades mean the row is
    // the whole of what has to go — settings, texts, sessions and keystrokes follow it
    deleteUser: {
      enabled: true,
    },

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
