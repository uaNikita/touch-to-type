// both databases, for as long as the migration to postgres is unfinished. `db` is the
// drizzle handle every new query goes through; the mongoose connection below is what
// server/models/** still needs, and it goes away with the last of them.
//
// index.mts imports this module first. that used to be load-bearing — mongoose had to
// have a connection before anything compiled a model — and for the postgres half it no
// longer is, since pg's Pool connects lazily on the first query and drizzle carries the
// schema rather than registering it globally. it stays first for the mongoose half.

import { drizzle } from 'drizzle-orm/node-postgres';
import mongoose from 'mongoose';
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

// ---------------------------------------------------------------- postgres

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
// reaches server/errors.mts on its own. the mongoose handler below throws instead, which
// takes the process down over one dropped socket; the pool just replaces the client, so
// this only has to be visible
pool.on('error', (error: Error) => {
  // eslint-disable-next-line no-console
  console.error(`postgres pool error (${host}:${port}/${name}):`, error.message);
});

const db = drizzle(pool, { schema });

// ---------------------------------------------------------------- mongo (temporary)

// `database` in the config now describes the postgres server, so the mongo half is
// hardcoded to the local default it always had. that is the whole of what is left to
// throw away: delete this section and the mongoose dependency once server/models/** is
// gone, and nothing else here has to change
const mongoURI = `mongodb://localhost:27017/${name}`;

mongoose.Promise = global.Promise;

mongoose.connect(mongoURI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

mongoose.set('useCreateIndex', true);

mongoose.connection.on('error', () => {
  throw new Error(`unable to connect to database: ${mongoURI}`);
});

export default db;
