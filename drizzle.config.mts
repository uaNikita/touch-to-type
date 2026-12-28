// what `drizzle-kit generate` and `drizzle-kit migrate` read. node runs it, so it is .mts like
// server/**

import { defineConfig } from 'drizzle-kit';

import config from './server/config.mts';

const {
  username,
  password,
  host,
  port,
  name,
} = config.database;

export default defineConfig({
  dialect: 'postgresql',
  // both halves, or the diff silently omits whichever file is missing: schema.mts holds our
  // tables and authSchema.mts better-auth's, and ours carry foreign keys into its `user`
  schema: ['./server/schema.mts', './server/authSchema.mts'],
  out: './server/migrations',
  // server/database.mts hands the same four to pg's Pool, so change both
  dbCredentials: {
    host,
    port,
    user: username,
    password,
    database: name,
    ssl: false,
  },
});
