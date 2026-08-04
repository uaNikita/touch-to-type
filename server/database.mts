// the connection pool and the drizzle handle every query goes through. `db` is the only
// export: import it, call it, there is no model layer above it.
//
// this used to open a mongoose connection as a side effect too, and index.mts listed it first
// so that a connection existed before anything compiled a model. neither is true any more —
// pg's Pool connects lazily on the first query, and drizzle carries the schema rather than
// registering it globally, so where this sits in an import list no longer matters.

import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import * as authSchema from './authSchema.mts';
import getConfig from './config.mts';
import * as appSchema from './schema.mts';

// better-auth's adapter finds its tables on the drizzle instance, so both halves have to be
// registered here — its four from authSchema.mts, ours from schema.mts
const schema = { ...appSchema, ...authSchema };

const {
  username,
  password,
  host,
  port,
  name,
} = getConfig('database');

// this module is evaluated twice, and the pool is cached across both. the process runs two
// module graphs on purpose — index.mts and the race sockets are node's, everything the request
// touches is vite's — and in development vite re-evaluates its half on every edit, so without
// this each save would open a pool and leave the last one holding idle connections
declare global {
  var ttPool: pg.Pool | undefined;
}

// pg names two of these differently from the config, which describes a database rather
// than a driver. drizzle.config.mts maps the same four for drizzle-kit — change both.
// username and password are absent from default.cjs on purpose: pg falls back to PGUSER
// and PGPASSWORD, so the local credentials never reach a committed file
const pool = globalThis.ttPool ?? new pg.Pool({
  host,
  port,
  user: username,
  password,
  database: name,
});

// fires for a client that dies while idle, not for a failed query — a query rejects and
// reaches server/errors.mts on its own. the mongoose handler this replaced threw instead,
// which took the process down over one dropped socket; the pool replaces the client, so this
// only has to be visible. attached once, with the pool it belongs to
if (!globalThis.ttPool) {
  pool.on('error', (error: Error) => {
    // eslint-disable-next-line no-console
    console.error(`postgres pool error (${host}:${port}/${name}):`, error.message);
  });

  globalThis.ttPool = pool;
}

const db = drizzle(pool, { schema });

// what the bootstrap calls on SIGTERM. the pool holds live sockets to postgres, and a process
// that exits without ending it leaves the server counting connections that nobody is coming
// back for. cleared off globalThis first, so a re-evaluation after this opens a fresh pool
// rather than handing out the closed one
export const closeDatabase = async () => {
  const existing = globalThis.ttPool;

  if (!existing) {
    return;
  }

  globalThis.ttPool = undefined;

  await existing.end();
};

export default db;
