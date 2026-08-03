// what `drizzle-kit generate` and `drizzle-kit migrate` read. it is .mts for the same
// reason server/** is: node strips the types and runs it, no bundler involved.

import { defineConfig } from 'drizzle-kit';

import getConfig from './server/config.mts';

const {
  username,
  password,
  host,
  port,
  name,
} = getConfig('database');

export default defineConfig({
  dialect: 'postgresql',
  schema: './server/schema.mts',
  out: './server/migrations',
  // the same four fields server/database.mts hands to pg's Pool, under drizzle-kit's
  // names for them — change both together
  dbCredentials: {
    host,
    port,
    user: username,
    password,
    database: name,
    ssl: false,
  },
});
