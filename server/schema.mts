// our half of the database. better-auth owns `user`, `session`, `account` and `verification`
// in server/authSchema.mts; everything here hangs off its `user`.
//
// drizzle infers the row types from these tables, so nothing is asserted twice —
// `typeof texts.$inferSelect` is the text row, and there is no hand-written interface for it
// to drift from.
//
// node loads this module itself, so it is .mts and every relative import names its
// extension. constants/ is reached from source for the same reason server/models/user.mts
// used to: it is plain esm and nothing else in it is pulled in along the way.

import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core';

import { user } from './authSchema.mts';

import { defaults } from '../constants/defaultState.ts';

import type { SyllableMode, UserMode } from '../constants/defaultState.ts';

// better-auth generates string ids, so every reference to a user is text rather than uuid
const userId = () => text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' });

// ---------------------------------------------------------------- texts

// one row per text, where mongo kept an array on the user document — so editing one text
// is an update of one row rather than a rewrite of the whole array
export const texts = pgTable('texts', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),

  userId: userId(),

  // the text split at the caret: what has been typed, and what is left. `last` is the
  // name the client has always used for the remainder
  typed: text('typed').notNull().default(''),
  last: text('last').notNull(),
});

// ---------------------------------------------------------------- settings

// one row per user, keyed by the user itself. kept out of better-auth's `user` table
// because that shape is its contract, not ours — only `bio` is declared to it as an
// additional field, since it is profile data rather than a preference
export const userSettings = pgTable('user_settings', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),

  keyboard: text('keyboard').notNull().default(defaults.user.keyboard),

  // which mode the visitor was last in. see CLAUDE.md before reaching for it to drive
  // anything: the Start buttons are the only thing that writes it
  mode: text('mode').$type<UserMode>().notNull().default(defaults.user.mode),

  metronomeOn: boolean('metronome_on').notNull().default(defaults.user.metronome.on),
  metronomeInterval: integer('metronome_interval')
    .notNull()
    .default(defaults.user.metronome.interval),

  // nulled rather than dangling when the selected text is deleted, which the array
  // could not express
  textSelectedId: integer('text_selected_id').references(() => texts.id, {
    onDelete: 'set null',
  }),

  syllableMode: text('syllable_mode')
    .$type<SyllableMode>()
    .notNull()
    .default(defaults.syllable.mode),

  fingersMaxLettersInWord: integer('fingers_max_letters_in_word')
    .notNull()
    .default(defaults.syllable.fingers.options.maxLettersInWord),
  // both of these are null until init() has run for the active keyboard
  fingersSetSize: integer('fingers_set_size'),

  freeMaxLettersInWord: integer('free_max_letters_in_word')
    .notNull()
    .default(defaults.syllable.free.options.maxLettersInWord),
  freeLetters: text('free_letters').array(),
}, table => [
  check('user_settings_mode', sql`${table.mode} in ('syllable', 'text', 'game')`),
  check('user_settings_syllable_mode', sql`${table.syllableMode} in ('fingers', 'free')`),
]);

// ---------------------------------------------------------------- statistic

// what the mongo `statistic` collection was, minus `strict: false` — the client posted
// whatever it liked and the schema declared five fields of it.
//
// `typing_sessions` rather than `sessions`: better-auth owns a `session` table for logins,
// and two tables a letter apart meaning entirely different things is a trap in the drizzle
// exports even though postgres keeps them distinct
export const typingSessions = pgTable('typing_sessions', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),

  userId: userId(),

  keyboard: text('keyboard').notNull(),
  mode: text('mode').$type<UserMode>().notNull(),

  // the client identifies a session by its start, which is what made the save an upsert.
  // unique here so that upsert is one ON CONFLICT rather than a select and a branch
  startedAt: timestamp('started_at', { withTimezone: true, precision: 3 }).notNull(),
  endedAt: timestamp('ended_at', { withTimezone: true, precision: 3 }).notNull(),
}, table => [
  unique('typing_sessions_user_started_at').on(table.userId, table.startedAt),
]);

// one row per distinct character of a session, where mongo nested an array inside the
// document. this is the table the statistic page's aggregates are for: accuracy per
// character is a GROUP BY over it instead of a sum in the browser
export const presses = pgTable('presses', {
  sessionId: bigint('session_id', { mode: 'number' })
    .notNull()
    .references(() => typingSessions.id, { onDelete: 'cascade' }),

  character: text('character').notNull(),

  // absent meant zero in the document; a column says zero
  hits: integer('hits').notNull().default(0),
  typos: integer('typos').notNull().default(0),
}, table => [
  primaryKey({ columns: [table.sessionId, table.character] }),
]);
