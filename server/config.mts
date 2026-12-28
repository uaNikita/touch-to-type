// everything the server is told from outside, and the one place it is read: each value is an
// environment variable, or the default a local server runs on.
//
// locally the variables live in .env, which is gitignored and optional; a deployment sets real
// ones (compose.yaml). .env.example has every name. **this file is committed, so a secret is
// never a default here** — and two never pass through it at all: pg reads PGPASSWORD itself, and
// better-auth BETTER_AUTH_SECRET.

import fs from 'node:fs';
import path from 'node:path';

import { site } from '../constants/site.ts';

// loaded here because every entry point goes through this module: server/index.mts, the
// migrator, the seed and drizzle.config.mts. a variable already in the environment wins over one
// in the file. the path is from the project root, since this module is bundled into
// build/server/assets/ as well
const envFile = path.join(process.cwd(), '.env');

if (fs.existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const { env } = process;

const port = Number(env.PORT || 5550);

const config = {
  port,

  // the origin canonical and og:url are built from. a production server that was not told its own
  // gets none, and both tags are then left out rather than emitted wrong
  publicUrl: env.PUBLIC_URL || (env.NODE_ENV === 'production' ? '' : `http://localhost:${port}`),

  // whether crawlers are let in. closed unless told otherwise, so that a forgotten variable cannot
  // open a site
  allowIndexing: env.ALLOW_INDEXING === '1',

  // Cloudflare Web Analytics' site token, and no beacon without one. set on the live site alone,
  // so a local server never counts its own visits
  analyticsToken: env.CLOUDFLARE_ANALYTICS_TOKEN || '',

  // with no username and password pg falls back to PGUSER and PGPASSWORD, which is how a local
  // server signs in
  database: {
    host: env.dbhost || 'localhost',
    port: Number(env.dbport || 5432),
    name: 'ttt',
    username: env.dbuser,
    password: env.dbpassword,
  },

  // the OAuth client *Continue with Google* runs on: a web client, where mail's below is a desktop
  // one, with `<origin>/api/auth/callback/google` registered as a redirect uri for every origin.
  // off until both are set
  googleAuth: {
    clientId: env.GOOGLE_CLIENT_ID || '',
    clientSecret: env.GOOGLE_CLIENT_SECRET || '',
  },

  mail: {
    user: 'touchtotype@gmail.com',
    from: `${site} <touchtotype@gmail.com>`,
    clientId: env.MAIL_CLIENT_ID || '',
    clientSecret: env.MAIL_CLIENT_SECRET || '',
    refreshToken: env.MAIL_REFRESH_TOKEN || '',
  },

  // who /privacy names as responsible for the data: GDPR wants a name and a postal address. it
  // leaves the section out while either is empty
  controller: {
    name: env.CONTROLLER_NAME || '',
    address: env.CONTROLLER_ADDRESS || '',
  },

  // how better-auth works out which address a request came from — server/auth.mts says what turns
  // on it. one of the two is set, depending on what the app stands behind
  clientIp: {
    // a header the platform sets and overwrites, such as cf-connecting-ip. one a client could send
    // for itself is worse here than none
    header: env.CLIENT_IP_HEADER || '',

    // or the proxies themselves, as addresses or CIDR ranges
    trustedProxies: (env.TRUSTED_PROXIES || '')
      .split(',')
      .map(value => value.trim())
      .filter(Boolean),
  },

  // empty means that half is off
  monitoring: {
    // where a server error is mailed, at most once an hour
    alertTo: env.ALERT_EMAIL || '',
    // the folder the nightly pg_dump writes into, as the app sees it. /health fails once the
    // newest dump there is more than a day old
    backupsDir: env.BACKUPS_DIR || '',
  },
};

export default config;
