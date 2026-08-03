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

// pg names two of these differently from the config, which describes a database rather
// than a driver. drizzle.config.mts maps the same four for drizzle-kit — change both.
// username and password are absent from default.cjs on purpose: pg falls back to PGUSER
// and PGPASSWORD, so the local credentials never reach a committed file
const pool = new pg.Pool({
  host,
  port,
  user: username,
  password,
  database: name,
});

// fires for a client that dies while idle, not for a failed query — a query rejects and
// reaches server/errors.mts on its own. the mongoose handler this replaced threw instead,
// which took the process down over one dropped socket; the pool replaces the client, so this
// only has to be visible
pool.on('error', (error: Error) => {
  // eslint-disable-next-line no-console
  console.error(`postgres pool error (${host}:${port}/${name}):`, error.message);
});

const db = drizzle(pool, { schema });

export default db;
