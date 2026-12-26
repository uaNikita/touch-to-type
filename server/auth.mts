// the better-auth instance. session-based: the cookie carries a reference to a `session`
// row rather than a self-contained token, so revoking a login is a delete and nothing
// signed ever reaches the client bundle.
//
// mounting it is deliberately not done here — see server/app.mts, where the handler has
// to sit ahead of express.json() or the auth client stalls.

import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { getOAuthState } from 'better-auth/api';

import getConfig from './config.mts';
import db from './database.mts';
import emailTemplates from './email-templates/index.mts';
import { createSettings } from './queries/settings.mts';
import sendMail from './utils/sendMail.mts';

import { isAvatar } from '../constants/avatars.ts';
import { DEFAULT_KEYBOARD, localeOf } from '../utils/locale.ts';
import { PASSWORD_MIN_LENGTH } from '../utils/validation.ts';

const { from } = getConfig('mail');
const { header: clientIpHeader, trustedProxies } = getConfig('clientIp');
const google = getConfig('googleAuth');

// whether *Continue with Google* exists at all. the credentials are a deployment fact and are
// unset locally by default, so the provider is only handed to better-auth when both are there
// — and the two forms ask this through their own loaders, because a button that leads to a 400
// is worse than no button
export const googleEnabled = Boolean(google.clientId && google.clientSecret);

// the layout a new account starts on: the one the language it was made in opens on, as an
// anonymous visitor's does. a copy the browser kept brings the page's layout along (`carryOver`
// in store/bootstrap.ts), but somebody who signs up straight away has no copy, and would start
// on the english board.
//
// the path the form asked to come back to is in that language: the email form hands it over with
// the request, and google's round trip carries it in the oauth state. a visitor writes that path,
// and the most a forged one can do is pick their own layout
const layoutOfSignUp = async (body: { callbackURL?: unknown } | undefined) => {
  const callbackURL = body?.callbackURL
    ?? (await getOAuthState().catch(() => null))?.callbackURL;

  const path = typeof callbackURL === 'string'
    ? URL.parse(callbackURL, 'http://localhost')?.pathname
    : undefined;

  return DEFAULT_KEYBOARD[localeOf(path ?? '/')];
};

// the tables live in server/authSchema.mts and are registered on the drizzle instance in
// server/database.mts, which is where the adapter looks them up
export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: 'pg' }),

  // without this better-auth derives the origin from the incoming request and warns that
  // callbacks and redirects may not follow. publicUrl is empty when PUBLIC_URL is unset in
  // production, and passing undefined then lets better-auth fall back to BETTER_AUTH_URL
  baseURL: getConfig('publicUrl') || undefined,

  // no `secret` here on purpose: better-auth reads BETTER_AUTH_SECRET from the environment,
  // which keeps it out of server/config/default.cjs — that file is committed
  emailAndPassword: {
    enabled: true,

    // better-auth's default too, written out so the form's rule and this one are one number
    minPasswordLength: PASSWORD_MIN_LENGTH,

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
        ...emailTemplates.passwordReset({ url }),
      });
    },
  },

  // spread rather than written flat, so that with no credentials better-auth is handed no
  // provider at all — `/sign-in/social` then refuses, which is what the button being absent
  // is protecting the visitor from
  ...(googleEnabled ? { socialProviders: { google } } : {}),

  account: {
    // one person, one account, whichever door they came through: without this, signing in
    // with google as an address that already has a password here is refused rather than
    // joined, and the visitor is left with a working account they cannot reach.
    //
    // **an address nobody confirmed is still refused**, as `account_not_linked`, and that is
    // better-auth's `requireLocalEmailVerified` left at its default on purpose. anybody can sign
    // up with somebody else's address: joined, the owner's google sign-in would land in an
    // account whose password the stranger knows. the sign-in page says what to do about it
    accountLinking: {
      enabled: true,
      trustedProviders: ['google'],
    },
  },

  emailVerification: {
    sendOnSignUp: true,

    // the link signs the visitor in on its way to the callback, so following it is the last
    // step rather than one more form. better-auth only does it for the click that confirms —
    // a second click on the same link arrives without a session, and the page it lands on
    // (`confirmationLanding` in components/AuthPage) tells the two apart
    autoSignInAfterVerification: true,

    sendVerificationEmail: async ({ user, url }) => {
      await sendMail({
        from,
        to: user.email,
        ...emailTemplates.emailVerification({ url }),
      });
    },
  },

  // **which address a request came from, and it is not a detail.** better-auth rate-limits
  // its own routes by ip — three sign-ins per ten seconds — and it reads that ip out of
  // x-forwarded-for. a chain carrying more than one address is unresolvable without knowing
  // which hops are proxies, so it resolves to nothing and every unidentified visitor shares a
  // single bucket: three sign-ins per ten seconds for the whole site, which anyone can put
  // themselves into deliberately by sending an x-forwarded-for of their own for the proxy to
  // append to.
  //
  // both ways out are deployment facts and both are empty until production.cjs fills them, so
  // an option is only passed when it has a value — an empty `ipAddressHeaders` would mean no
  // header is read at all rather than the default one. express's own `trust proxy` does not
  // cover any of this: better-auth reads its own options.
  //
  // it fails closed either way. what it must never be given is a header a client can set for
  // itself, which is an unlimited number of sign-in attempts under as many identities as the
  // attacker cares to invent
  advanced: {
    ipAddress: {
      ...(clientIpHeader ? { ipAddressHeaders: [clientIpHeader] } : {}),
      ...(trustedProxies.length ? { trustedProxies } : {}),
    },
  },

  // the settings row belongs to the account, so it is created with it. without this the
  // first authenticated read creates it, which makes GET /api/user — and therefore a plain
  // page render — perform an insert. queries/settings keeps a fallback for accounts that
  // predate this hook
  databaseHooks: {
    user: {
      create: {
        after: async (created, context) => {
          await createSettings(created.id, await layoutOfSignUp(context?.body));
        },
      },
    },
  },

  user: {
    // off by default. /settings/account offers it, and the schema's cascades mean the row is
    // the whole of what has to go — settings, learn progress, sessions, keystrokes and race
    // results follow it
    deleteUser: {
      enabled: true,
    },

    additionalFields: {
      // ours rather than better-auth's, declared so it accepts and returns the field
      bio: {
        type: 'string',
        required: false,
      },

      // the picture the account wears in the header. the column has no check constraint (see
      // authSchema.mts), so this is what keeps it to the table's ids — null puts the letter
      // back. a standard schema written out rather than a library for one `includes`
      avatar: {
        type: 'string',
        required: false,
        validator: {
          input: {
            '~standard': {
              version: 1,
              vendor: 'touch-to-type',
              validate: (value: unknown) => (
                value === null || isAvatar(value)
                  ? { value }
                  : { issues: [{ message: 'Unknown avatar' }] }
              ),
            },
          },
        },
      },
    },
  },
});
