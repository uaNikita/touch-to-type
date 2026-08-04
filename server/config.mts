// where the config package looks, and the one typed door to what it finds — nothing
// else in server/** imports `config` directly.

import { createRequire } from 'node:module';
import path from 'node:path';

// the project root, not this module's own directory. app.mts is the entry of the ssr build, so
// this file is bundled into build/server/assets/ — and import.meta.url would then name a
// directory with no config/ under it at all. every way the process is started runs from the
// root: npm start, start-prod, the Procfile, and drizzle-kit loading drizzle.config.mts
process.env.NODE_CONFIG_DIR = path.join(process.cwd(), 'server/config');

// the assignment above has to happen before the config package is first evaluated,
// and an import declaration is hoisted over every statement in its own module. a
// dynamic import would express the ordering too, but it would make this module — and
// through it most of server/** — asynchronous for the sake of one synchronous read
const config: typeof import('config') = createRequire(import.meta.url)('config');

export interface DatabaseConfig {
  host: string;
  port: number;
  name: string;
  // the deployed database is reached with credentials; the local one is not
  username?: string;
  password?: string;
}

export interface MailConfig {
  user: string;
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  from: string;
}

// what server/config/*.cjs must between them provide. default.cjs holds all of it, and
// production.cjs overrides the deployment-specific half out of the environment.
// no secret is declared here: the database credentials come from PGUSER/PGPASSWORD, the
// session secret from BETTER_AUTH_SECRET, and mail's OAuth trio from MAIL_* — see .env.example
export interface AppConfig {
  database: DatabaseConfig;
  mail: MailConfig;
  port: number;
  allowIndexing: boolean;
  publicUrl: string;
}

// config.get is generic over a type it has no way to infer, so without this every
// call site would either repeat a type argument or quietly read back `unknown`
const getConfig = <K extends keyof AppConfig>(key: K): AppConfig[K] => (
  config.get<AppConfig[K]>(key)
);

export default getConfig;
