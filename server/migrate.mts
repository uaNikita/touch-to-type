// applies server/migrations/ on a deploy, before the app starts (compose.yaml). `npm run
// db-migrate` goes through drizzle-kit, a devDependency the production image does not carry. both
// read the same folder and keep the same journal table, so a database migrated by one is up to date
// for the other

import { migrate } from 'drizzle-orm/node-postgres/migrator';

import db, { closeDatabase } from './database.mts';
import log from './utils/log.mts';

await migrate(db, { migrationsFolder: 'server/migrations' });
log.info('migrated');
await closeDatabase();
