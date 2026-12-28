// our half of the database. better-auth's four tables are in authSchema.mts, and everything here
// hangs off its `user`, except `texts`, which is shipped content and belongs to no one.
//
// drizzle infers the row types, `typeof texts.$inferSelect` and so on, so there is no interface to
// write by hand and none to drift

import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core';

import { user } from './authSchema.mts';

import {
  defaults,
  METRONOME_MAX_MS,
  METRONOME_MIN_MS,
  SETTING_VALUES,
  VOLUME_MAX,
  VOLUME_MIN,
} from '../constants/defaultState.ts';

import type {
  DarkPalette, KeypadSettings, LightPalette, LineSettings, SpeedUnit, Theme, UserMode,
} from '../constants/defaultState.ts';
import { KEYBOARD_NAMES, LANGUAGE_NAMES } from '../constants/languages/types.ts';

import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import type { KeyboardName, LanguageName } from '../constants/languages/types.ts';
import type { TextSource } from '../constants/texts.ts';

// better-auth generates string ids, so every reference to a user is text rather than uuid
const userId = () => text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' });

// `column in (…)`, from a list our own source owns. `sql.raw` because an interpolated value becomes
// a bind parameter, and drizzle-kit would write `$1` into the migration, which no CHECK can be
// created with. nothing needs escaping: every value is a member of a const tuple in constants/
const oneOf = (column: AnyPgColumn, values: readonly (string | number)[]) => sql`${column} in (${
  sql.raw(values.map(value => (typeof value === 'number' ? String(value) : `'${value}'`)).join(', '))
})`;

// the same for a setting that is a range rather than a list
const within = (column: AnyPgColumn, min: number, max: number) => (
  sql`${column} between ${sql.raw(String(min))} and ${sql.raw(String(max))}`
);

// the catalogue. nobody owns a text and nobody edits one, so there is no user here
export const texts = pgTable('texts', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),

  content: text('content').notNull(),

  source: text('source').$type<TextSource>().notNull(),

  // the layout's language rather than its name: russian's layouts all type the same russian
  language: text('language').$type<LanguageName>().notNull(),
}, table => [
  check('texts_source', sql`${table.source} in ('quotes', 'motivational', 'facts')`),
  check('texts_language', oneOf(table.language, LANGUAGE_NAMES)),
  // the bounds the mode is built around. constants/texts.ts has the same two for the client
  check('texts_content_length', sql`char_length(${table.content}) between 100 and 200`),
]);

// one row per user, kept out of better-auth's `user` because that shape is its contract: only `bio`
// and `avatar` are declared to it, as profile data rather than preferences
export const userSettings = pgTable('user_settings', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),

  keyboard: text('keyboard').$type<KeyboardName>().notNull().default(defaults.user.keyboard),

  // here rather than in the browser: the server puts it on <html> as it renders, so a signed-in
  // visitor never gets one frame of the other theme
  theme: text('theme').$type<Theme>().notNull().default(defaults.user.theme),

  // which palette each of the two themes wears, on <html> for the same reason
  lightPalette: text('light_palette').$type<LightPalette>().notNull()
    .default(defaults.user.lightPalette),
  darkPalette: text('dark_palette').$type<DarkPalette>().notNull()
    .default(defaults.user.darkPalette),

  // `locale` until the visitor picks a unit, since which one that is depends on the page's language
  speedUnit: text('speed_unit').$type<SpeedUnit>().notNull().default(defaults.user.speedUnit),

  // no `mode` column: the page says which mode you are in, and a column saying it too could only
  // disagree. `typing_sessions.mode` is there because a saved session outlives its page
  metronomeOn: boolean('metronome_on').notNull().default(defaults.user.metronome.on),
  metronomeInterval: integer('metronome_interval')
    .notNull()
    .default(defaults.user.metronome.interval),
  metronomeVolume: integer('metronome_volume').notNull().default(defaults.user.metronome.volume),

  // how the typing line is drawn. a column per setting, because a check constraint can guard a
  // column and cannot guard a key inside a json blob
  lineFont: text('line_font').$type<LineSettings['font']>().notNull().default(defaults.user.line.font),
  lineSize: text('line_size').$type<LineSettings['size']>().notNull().default(defaults.user.line.size),
  lineWeight: integer('line_weight')
    .$type<LineSettings['weight']>()
    .notNull()
    .default(defaults.user.line.weight),
  lineWhitespace: boolean('line_whitespace').notNull().default(defaults.user.line.whitespace),
  lineWhitespaceMark: text('line_whitespace_mark')
    .$type<LineSettings['whitespaceMark']>()
    .notNull()
    .default(defaults.user.line.whitespaceMark),
  lineCaret: text('line_caret')
    .$type<LineSettings['caret']>()
    .notNull()
    .default(defaults.user.line.caret),
  lineCaretMovement: text('line_caret_movement')
    .$type<LineSettings['caretMovement']>()
    .notNull()
    .default(defaults.user.line.caretMovement),

  // how the on-screen keyboard is drawn, and how much it gives away
  keypadDesign: text('keypad_design')
    .$type<KeypadSettings['design']>()
    .notNull()
    .default(defaults.user.keypad.design),
  keypadLabels: boolean('keypad_labels').notNull().default(defaults.user.keypad.labels),
  keypadFingerColours: boolean('keypad_finger_colours')
    .notNull()
    .default(defaults.user.keypad.fingerColours),
  keypadNextKey: boolean('keypad_next_key').notNull().default(defaults.user.keypad.nextKey),
  keypadBoard: text('keypad_board')
    .$type<KeypadSettings['board']>()
    .notNull()
    .default(defaults.user.keypad.board),
  keypadSound: boolean('keypad_sound').notNull().default(defaults.user.keypad.sound),
  keypadMissSound: boolean('keypad_miss_sound').notNull().default(defaults.user.keypad.missSound),
  keypadVolume: integer('keypad_volume').notNull().default(defaults.user.keypad.volume),
}, table => [
  check('user_settings_keyboard', oneOf(table.keyboard, KEYBOARD_NAMES)),
  // the lists are SETTING_VALUES', so a value added to the app is one the column takes after a
  // migration. PATCH /api/user refuses anything else with a 400; this is what the column may hold
  // whoever writes it
  check('user_settings_theme', oneOf(table.theme, SETTING_VALUES.theme)),
  check(
    'user_settings_light_palette',
    oneOf(table.lightPalette, SETTING_VALUES.lightPalette),
  ),
  check('user_settings_dark_palette', oneOf(table.darkPalette, SETTING_VALUES.darkPalette)),
  check('user_settings_speed_unit', oneOf(table.speedUnit, SETTING_VALUES.speedUnit)),
  check('user_settings_line_font', oneOf(table.lineFont, SETTING_VALUES.lineFont)),
  check('user_settings_line_size', oneOf(table.lineSize, SETTING_VALUES.lineSize)),
  check('user_settings_line_weight', oneOf(table.lineWeight, SETTING_VALUES.lineWeight)),
  check(
    'user_settings_line_whitespace_mark',
    oneOf(table.lineWhitespaceMark, SETTING_VALUES.lineWhitespaceMark),
  ),
  check('user_settings_line_caret', oneOf(table.lineCaret, SETTING_VALUES.lineCaret)),
  check(
    'user_settings_line_caret_movement',
    oneOf(table.lineCaretMovement, SETTING_VALUES.lineCaretMovement),
  ),
  check('user_settings_keypad_design', oneOf(table.keypadDesign, SETTING_VALUES.keypadDesign)),
  check('user_settings_keypad_board', oneOf(table.keypadBoard, SETTING_VALUES.keypadBoard)),
  // the bounds are the sliders' own
  check(
    'user_settings_metronome_interval',
    within(table.metronomeInterval, METRONOME_MIN_MS, METRONOME_MAX_MS),
  ),
  check(
    'user_settings_metronome_volume',
    within(table.metronomeVolume, VOLUME_MIN, VOLUME_MAX),
  ),
  check('user_settings_keypad_volume', within(table.keypadVolume, VOLUME_MIN, VOLUME_MAX)),
]);

// how far through each course an account is, one row per language. the level is stored rather than
// derived: mastery moves in both directions, so one worked out from the scores would take a letter
// back off a visitor having a bad day
export const learnProgress = pgTable('learn_progress', {
  userId: userId(),

  language: text('language').$type<LanguageName>().notNull(),

  level: integer('level').notNull().default(1),

  // whether the course's exam has been passed
  finished: boolean('finished').notNull().default(false),
}, table => [
  primaryKey({ columns: [table.userId, table.language] }),
  check('learn_progress_language', oneOf(table.language, LANGUAGE_NAMES)),
  check('learn_progress_level', sql`${table.level} >= 1`),
]);

// one row per letter the account has met. `accuracy` is the recency-weighted share of touches that
// landed, and `timed` and `ms` are the same pair for how long the letter takes to reach. `mastery`
// is computed from the other five (constants/learn.ts) and stored, so that a query can order by it.
//
// the language is part of the key because the marks are in every course: a comma typed on the
// russian layout is another key, and another finger, from the english one
export const learnLetters = pgTable('learn_letters', {
  userId: userId(),

  language: text('language').$type<LanguageName>().notNull(),

  character: text('character').notNull(),

  typed: integer('typed').notNull().default(0),
  mistakes: integer('mistakes').notNull().default(0),

  accuracy: real('accuracy').notNull().default(1),

  timed: integer('timed').notNull().default(0),
  ms: integer('ms').notNull().default(0),

  mastery: integer('mastery').notNull().default(0),
}, table => [
  primaryKey({ columns: [table.userId, table.language, table.character] }),
  check('learn_letters_language', oneOf(table.language, LANGUAGE_NAMES)),
]);

// `typing_sessions` rather than `sessions`: better-auth owns a `session` table for logins, and two
// tables a letter apart would be a trap in the drizzle exports
export const typingSessions = pgTable('typing_sessions', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),

  userId: userId(),

  keyboard: text('keyboard').notNull(),
  mode: text('mode').$type<UserMode>().notNull(),

  // null when it was no catalogue text, and null again once the text is retired: the session is
  // still a fact about the visitor without it
  textId: integer('text_id').references(() => texts.id, { onDelete: 'set null' }),

  // the client identifies a session by its start, so a double submit lands on the same row
  startedAt: timestamp('started_at', { withTimezone: true, precision: 3 }).notNull(),
  endedAt: timestamp('ended_at', { withTimezone: true, precision: 3 }).notNull(),
}, table => [
  unique('typing_sessions_user_started_at').on(table.userId, table.startedAt),
  // the unique above serves every lookup by user. this one is for what reads the *text*: `on delete
  // set null` checks this column for every catalogue row removed, a sequential scan per row without
  // it, and `pickText`'s NOT EXISTS asks which texts an account has already been through
  index('typing_sessions_user_text').on(table.userId, table.textId),
]);

// one row per distinct character of a session, so accuracy per character is a GROUP BY over it
export const presses = pgTable('presses', {
  sessionId: bigint('session_id', { mode: 'number' })
    .notNull()
    .references(() => typingSessions.id, { onDelete: 'cascade' }),

  // the character the lesson asked for, not the one that arrived: charging a typo to the key that
  // was pressed leaves the key you cannot type looking clean. press_confusions has what arrived
  character: text('character').notNull(),

  hits: integer('hits').notNull().default(0),
  typos: integer('typos').notNull().default(0),

  // summed time to press, so the average is total_ms / (hits + typos). a key typed correctly but
  // slowly is invisible in the two counts, and it is exactly the one worth drilling next
  totalMs: integer('total_ms').notNull().default(0),
}, table => [
  primaryKey({ columns: [table.sessionId, table.character] }),
]);

// what arrived instead: `presses` can say 'm' was missed twelve times, and only this can say that
// eleven of them were 'n'
export const pressConfusions = pgTable('press_confusions', {
  sessionId: bigint('session_id', { mode: 'number' })
    .notNull()
    .references(() => typingSessions.id, { onDelete: 'cascade' }),

  expected: text('expected').notNull(),
  actual: text('actual').notNull(),

  count: integer('count').notNull().default(0),
}, table => [
  primaryKey({ columns: [table.sessionId, table.expected, table.actual] }),
]);

// one row per racer per race. not a mode of `typing_sessions`: a place and the size of the field
// are what only the server saw, where a session comes from the client, which saw the typos
export const raceResults = pgTable('race_results', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),

  userId: userId(),

  // groups the rows of one race. not a foreign key: races live in memory, so there is no table for
  // one
  raceId: text('race_id').notNull(),

  textId: integer('text_id').references(() => texts.id, { onDelete: 'set null' }),

  // the animal they raced as. drawn at random each time, so the account does not say it
  animal: text('animal').notNull(),

  place: integer('place').notNull(),
  fieldSize: integer('field_size').notNull(),

  // milliseconds from the starting gun, and null for a racer who never reached the flag
  timeMs: integer('time_ms'),

  // how much of the text they typed, 0 to 1: all there is to say about a racer who did not finish
  progress: real('progress').notNull(),

  finishedAt: timestamp('finished_at', { withTimezone: true, precision: 3 }).notNull(),
}, table => [
  // one result per racer per race, which makes a retried insert harmless
  unique('race_results_user_race').on(table.userId, table.raceId),
  // `on delete set null` reads this table by text: without it, removing one catalogue row scans
  // every result ever recorded
  index('race_results_text_id').on(table.textId),
  check('race_results_place', sql`${table.place} between 1 and ${table.fieldSize}`),
  check('race_results_progress', sql`${table.progress} between 0 and 1`),
]);
