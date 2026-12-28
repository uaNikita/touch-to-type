// the connection pool and the drizzle handle every query goes through. the pool connects lazily, on
// the first query, so where this sits in an import list does not matter

import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import * as authSchema from './authSchema.mts';
import config from './config.mts';
import * as appSchema from './schema.mts';
import log, { errorFields } from './utils/log.mts';

// better-auth's adapter finds its tables on the drizzle instance, so both halves are on it
const schema = { ...appSchema, ...authSchema };

const {
  username,
  password,
  host,
  port,
  name,
} = config.database;

// this module is evaluated twice, since the process runs two module graphs: index.mts and the race
// sockets are node's, everything a request touches is vite's. in development vite re-evaluates its
// half on every edit, and without this each save would open a pool and leave the last one holding
// idle connections
declare global {
  var ttPool: pg.Pool | undefined;
}

// drizzle.config.mts maps the same four for drizzle-kit, so change both. username and password are
// undefined locally, and pg then falls back to PGUSER and PGPASSWORD
const pool = globalThis.ttPool ?? new pg.Pool({
  host,
  port,
  user: username,
  password,
  database: name,
});

// a client that died while idle, not a failed query, which rejects on its own. don't throw here:
// that takes the process down over one dropped socket, and the pool replaces the client
if (!globalThis.ttPool) {
  pool.on('error', (error: Error) => {
    log.error('postgres pool error', {
      host, port, name, ...errorFields(error),
    });
  });

  globalThis.ttPool = pool;
}

const db = drizzle(pool, { schema });

// for the bootstrap, on SIGTERM: a process that exits without this leaves postgres counting
// connections nobody is coming back for. cleared off globalThis first, so that a re-evaluation
// opens a fresh pool rather than handing out the closed one
export const closeDatabase = async () => {
  const existing = globalThis.ttPool;

  if (!existing) {
    return;
  }

  globalThis.ttPool = undefined;

  await existing.end();
};

export default db;
