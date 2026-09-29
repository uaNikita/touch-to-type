const { env } = process;

module.exports = {
  database: {
    host: 'localhost',
    port: 5432,
    name: 'ttt',
  },
  port: 5550,
  // the site is closed to crawlers until it is finished. false everywhere by
  // default on purpose: a forgotten environment variable must not open it
  allowIndexing: false,
  // the origin canonical and og:url are built from. empty means both are omitted
  // rather than emitted wrong, which is what an unset PUBLIC_URL gives in production
  publicUrl: 'http://localhost:5550',

  // how better-auth is to work out which address a request came from — server/auth.mts is the
  // only reader, and the comment there says what turns on it. both are empty here because
  // nothing sits in front of a local server, and because better-auth answers localhost for
  // itself outside production
  clientIp: {
    header: '',
    trustedProxies: [],
  },

  // this file is committed, so the three OAuth credentials are read from the environment for
  // the same reason PGPASSWORD and BETTER_AUTH_SECRET are — see .env.example. they used to sit
  // here in plain text, and they are in git history: whoever wires mail up again has to issue
  // a new client rather than recover those. the address is not a secret and stays
  // *Continue with Google*, and it is off until both of these are set — see GoogleAuthConfig
  // in server/config.mts for why this is not the same OAuth client the mail below uses
  googleAuth: {
    clientId: env.GOOGLE_CLIENT_ID || '',
    clientSecret: env.GOOGLE_CLIENT_SECRET || '',
  },

  mail: {
    user: 'touchtotype@gmail.com',

    // the display name is the app's, and this is the one copy of it that cannot import the
    // name from constants/meta.ts — the `config` package require()s this file as CommonJS.
    // the address either side of it is an address rather than the name, and does not follow it
    from: 'Touch to Type <touchtotype@gmail.com>',
    clientId: env.MAIL_CLIENT_ID || '',
    clientSecret: env.MAIL_CLIENT_SECRET || '',
    refreshToken: env.MAIL_REFRESH_TOKEN || '',
  },
};
