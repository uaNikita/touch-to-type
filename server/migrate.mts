// applies server/migrations/ on a deploy, before the app starts — compose.yaml runs it as a
// one-off service the app waits on.
//
// `npm run db-migrate` does the same through drizzle-kit, but drizzle-kit is a devDependency and
// the production image carries none of those. drizzle-orm's own migrator reads the same folder
// and keeps the same journal table (drizzle.__drizzle_migrations), so the two are interchangeable:
// a database migrated by one is up to date for the other

import { migrate } from 'drizzle-orm/node-postgres/migrator';

import db, { closeDatabase } from './database.mts';
import log from './utils/log.mts';

await migrate(db, { migrationsFolder: 'server/migrations' });
log.info('migrated');
await closeDatabase();
