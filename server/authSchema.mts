// better-auth's own four tables, kept apart from server/schema.mts because their shape is
// its contract rather than ours: adding a plugin or upgrading the library changes what it
// expects here, and none of it should be tangled up with the tables we design.
//
// the field list is not guessed — it comes from `getAuthTables()` in better-auth/db, which
// is what the library itself reads. re-derive it from there rather than from a doc page if
// you ever need to check:
//
//   node -e "import('better-auth/db').then(m => console.log(m.getAuthTables({})))"
//
// the adapter looks columns up by the *javascript property* on these tables, not by the sql
// column name, which is why the properties stay camelCase while the columns are snake_case
// like everything else in the database.

import { boolean, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

// ids are strings, not uuids: better-auth generates them itself, so there is no database
// default here and every reference to a user elsewhere is `text`
export const user = pgTable('user', {
  id: text('id').primaryKey(),

  // better-auth declares this required, and its signUpEmail takes it as a parameter — the
  // signup form only collects an address today, so whatever mounts the route has to supply
  // something for it
  name: text('name').notNull(),

  email: text('email').notNull().unique(),

  // what our `users.active` was
  emailVerified: boolean('email_verified').notNull().default(false),

  image: text('image'),

  // ours, declared to better-auth through `additionalFields` so it accepts and returns it
  bio: text('bio'),

  // ours the same way: one of the ids in constants/avatars.ts, or null for the first letter of
  // the name. no check constraint, because the list grows with a line in that table and a
  // constraint would make every new picture a migration — auth.mts refuses what is not on it
  avatar: text('avatar'),

  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// what our `refresh_tokens` was, and the whole of session-based auth: the cookie carries a
// reference to a row here rather than a self-contained jwt, so a logout is a delete
export const session = pgTable('session', {
  id: text('id').primaryKey(),

  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),

  token: text('token').notNull().unique(),

  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),

  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),

  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// credentials, one row per provider. the email/password hash lives in `password` here
// rather than on the user — which is why our `users.password_hash` has no counterpart above
export const account = pgTable('account', {
  id: text('id').primaryKey(),

  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),

  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),

  password: text('password'),

  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
  scope: text('scope'),

  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// what our `verifications` was, generic rather than typed: `identifier` says what is being
// verified and `value` carries the token, so email confirmation and password reset share it
export const verification = pgTable('verification', {
  id: text('id').primaryKey(),

  identifier: text('identifier').notNull(),
  value: text('value').notNull(),

  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),

  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
