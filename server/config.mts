// where the config package looks, and the one typed door to what it finds — nothing
// else in server/** imports `config` directly.

import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// import.meta.dirname would read the same, and does under node — but drizzle-kit loads
// drizzle.config.mts (and through it this module) via a commonjs transform, where only
// import.meta.url survives. deriving the directory from it works under both
process.env.NODE_CONFIG_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'config');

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

// what server/config/*.js must between them provide. default.js holds all of it, and
// production.js overrides the deployment-specific half out of the environment
export interface AppConfig {
  database: DatabaseConfig;
  mail: MailConfig;
  saltRounds: number;
  secretKey: string;
  port: number;
  allowIndexing: boolean;
  publicUrl: string;
  accessTokenLiveTime: string;
  refreshTokenLiveTime: string;
}

// config.get is generic over a type it has no way to infer, so without this every
// call site would either repeat a type argument or quietly read back `unknown`
const getConfig = <K extends keyof AppConfig>(key: K): AppConfig[K] => (
  config.get<AppConfig[K]>(key)
);

export default getConfig;
