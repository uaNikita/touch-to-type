// better-auth's own four tables, apart from server/schema.mts because their shape is its contract
// rather than ours: a plugin or an upgrade changes what it expects here. re-derive the fields from
// the library rather than from a doc page:
//
// node -e "import('better-auth/db').then(m => console.log(m.getAuthTables({})))"
//
// the adapter looks a column up by the *javascript property*, which is why the properties stay
// camelCase while the columns are snake_case

import { boolean, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

// strings, not uuids: better-auth generates them itself, so every reference to a user is `text`
export const user = pgTable('user', {
  id: text('id').primaryKey(),

  // better-auth requires it. the sign-up form sends the part of the address before the @
  name: text('name').notNull(),

  email: text('email').notNull().unique(),

  emailVerified: boolean('email_verified').notNull().default(false),

  image: text('image'),

  // ours, declared to better-auth through `additionalFields` so that it accepts and returns it
  bio: text('bio'),

  // ours the same way: an id in constants/avatars.ts, or null for the first letter of the name. no
  // check constraint, which would make every new picture a migration: auth.mts refuses what is not
  // on the list
  avatar: text('avatar'),

  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// the cookie carries a reference to a row here rather than a jwt, so a logout is a delete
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

// credentials, one row per provider. the password hash lives here rather than on the user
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

// `identifier` says what is being verified and `value` carries the token, so confirming an address
// and resetting a password share it
export const verification = pgTable('verification', {
  id: text('id').primaryKey(),

  identifier: text('identifier').notNull(),
  value: text('value').notNull(),

  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),

  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
