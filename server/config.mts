// where the config package looks, and the one typed door to what it finds — nothing
// else in server/** imports `config` directly.

import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

// every secret the app needs is an environment variable, because server/config/ is committed:
// PGUSER and PGPASSWORD, BETTER_AUTH_SECRET, and mail's OAuth trio. locally they live in .env,
// which is gitignored and optional — a deployment sets real environment variables and has no
// such file. this is the one place it is read, and it is here because this module is the door
// every entry point goes through: server/index.mts, the seed, and drizzle.config.mts.
//
// a variable already in the environment wins over one in the file, node's own rule for
// --env-file, so exporting one by hand still overrides what is written here
const envFile = path.join(process.cwd(), '.env');

if (fs.existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

// the project root, not this module's own directory. app.mts is the entry of the ssr build, so
// this file is bundled into build/server/assets/ — and import.meta.url would then name a
// directory with no config/ under it at all. every way the process is started runs from the
// root: npm start, start-prod, the docker image, and drizzle-kit loading drizzle.config.mts
process.env.NODE_CONFIG_DIR = path.join(process.cwd(), 'server/config');

// the assignment above has to happen before the config package is first evaluated,
// and an import declaration is hoisted over every statement in its own module. a
// dynamic import would express the ordering too, but it would make this module — and
// through it most of server/** — asynchronous for the sake of one synchronous read
const config: typeof import('config') = createRequire(import.meta.url)('config');

interface DatabaseConfig {
  host: string;
  port: number;
  name: string;
  // the deployed database is reached with credentials; the local one is not
  username?: string;
  password?: string;
}

// what better-auth identifies a visitor by, and the whole of what stands between a rate limit
// per address and one shared bucket for everybody — see `advanced.ipAddress` in server/auth.mts.
// both are deployment facts, so both are empty until production.cjs fills them from the
// environment
interface ClientIpConfig {
  // one header the platform sets itself, e.g. 'cf-connecting-ip'
  header: string;
  // the proxies in front of the app, as addresses or CIDR ranges
  trustedProxies: string[];
}

// the OAuth client *Continue with Google* runs on, and a different one from mail's: that is a
// desktop client minting a refresh token for one mailbox, and this is a **web** client with
// `<origin>/api/auth/callback/google` registered as a redirect uri — one per environment. both
// empty is the normal local state, and then better-auth is never given the provider and the
// button is never drawn
interface GoogleAuthConfig {
  clientId: string;
  clientSecret: string;
}

interface MailConfig {
  user: string;
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  from: string;
}

// the person /privacy names as responsible for the data, out of CONTROLLER_NAME and
// CONTROLLER_ADDRESS. the page draws the section only when both are set
interface ControllerConfig {
  name: string;
  address: string;
}

// ALERT_EMAIL and BACKUPS_DIR, read in every mode. empty means that half is off
interface MonitoringConfig {
  alertTo: string;
  backupsDir: string;
}

// what server/config/*.cjs must between them provide. default.cjs holds all of it, and
// production.cjs overrides the deployment-specific half out of the environment.
// no secret is declared here: the database credentials come from PGUSER/PGPASSWORD, the
// session secret from BETTER_AUTH_SECRET, mail's OAuth trio from MAIL_* and google's pair from
// GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET — see .env.example
interface AppConfig {
  database: DatabaseConfig;
  mail: MailConfig;
  googleAuth: GoogleAuthConfig;
  port: number;
  allowIndexing: boolean;
  publicUrl: string;
  analyticsToken: string;
  controller: ControllerConfig;
  clientIp: ClientIpConfig;
  monitoring: MonitoringConfig;
}

// config.get is generic over a type it has no way to infer, so without this every
// call site would either repeat a type argument or quietly read back `unknown`
const getConfig = <K extends keyof AppConfig>(key: K): AppConfig[K] => (
  config.get<AppConfig[K]>(key)
);

export default getConfig;
