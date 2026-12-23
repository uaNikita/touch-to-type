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
  // Cloudflare Web Analytics' site token. empty here so a local server never counts its own
  // visits; production.cjs reads it from the environment, and empty there means no beacon
  analyticsToken: '',

  // who runs the site, which /privacy has to say before it is opened — GDPR wants the
  // controller named, with a postal address. read from the environment in every mode rather
  // than written here, because this file is committed and the address is somebody's own.
  // either one empty and the page leaves the section out
  controller: {
    name: env.CONTROLLER_NAME || '',
    address: env.CONTROLLER_ADDRESS || '',
  },

  // what server/health.mts checks and where server/alerts.mts writes. both empty unless the
  // environment says otherwise: a local server has no backups to watch, and its 500s are
  // somebody debugging rather than news
  monitoring: {
    // where a server error is mailed, at most once an hour
    alertTo: env.ALERT_EMAIL || '',
    // the folder the nightly pg_dump writes into, as the app sees it. /health fails once the
    // newest dump there is more than a day old
    backupsDir: env.BACKUPS_DIR || '',
  },

  // how better-auth is to work out which address a request came from — server/auth.mts is the
  // only reader, and the comment there says what turns on it. both are empty here because
  // nothing sits in front of a local server, and because better-auth answers localhost for
  // itself outside production
  clientIp: {
    header: '',
    trustedProxies: [],
  },

  // the provider behind *Continue with Google*, off until both of these are set — see
  // GoogleAuthConfig in server/config.mts for why this is not the OAuth client mail uses
  googleAuth: {
    clientId: env.GOOGLE_CLIENT_ID || '',
    clientSecret: env.GOOGLE_CLIENT_SECRET || '',
  },

  // this file is committed, so the OAuth credentials come from the environment, like
  // PGPASSWORD and BETTER_AUTH_SECRET — see .env.example. the address is not a secret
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
