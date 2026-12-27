// our half of the database. better-auth owns `user`, `session`, `account` and `verification`
// in server/authSchema.mts; everything here hangs off its `user` — except `texts`, which is
// shipped content and belongs to no one.
//
// drizzle infers the row types from these tables, so nothing is asserted twice —
// `typeof texts.$inferSelect` is the text row, and there is no hand-written interface for it
// to drift from.
//
// node loads this module itself, so it is .mts and every relative import names its
// extension. constants/ is still reached from source: it is plain esm, and nothing else in
// it is pulled in along the way.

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

// `column in (…)`, built from a list our own source owns rather than from a literal repeated
// beside it. `sql.raw` because an interpolated value becomes a bind parameter, and drizzle-kit
// writes those into the migration as `$1` — which is not something a CHECK can be created with.
// nothing here needs escaping: every value is a member of a const tuple in constants/
const oneOf = (column: AnyPgColumn, values: readonly (string | number)[]) => sql`${column} in (${
  sql.raw(values.map(value => (typeof value === 'number' ? String(value) : `'${value}'`)).join(', '))
})`;

// the same for a setting that is a range rather than a list
const within = (column: AnyPgColumn, min: number, max: number) => (
  sql`${column} between ${sql.raw(String(min))} and ${sql.raw(String(max))}`
);

// ---------------------------------------------------------------- texts

// the catalogue, and it belongs to nobody. this was one row per user-owned text with the
// caret position in the row, so the table carried the content *and* the progress through
// it. neither is ours to keep: no one owns a text now, no one edits one, and where the
// caret sits lives in the browser for as long as the run lasts and nowhere after it
export const texts = pgTable('texts', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),

  content: text('content').notNull(),

  source: text('source').$type<TextSource>().notNull(),

  // which layout can type it: the keyboard's language tag, not its name — russian's two
  // layouts type the same russian
  language: text('language').$type<LanguageName>().notNull(),
}, table => [
  check('texts_source', sql`${table.source} in ('quotes', 'motivational', 'facts')`),
  check('texts_language', oneOf(table.language, LANGUAGE_NAMES)),
  // the bounds the mode is built around, kept here rather than in the seed's good
  // intentions. constants/texts.ts names the same two numbers for the client
  check('texts_content_length', sql`char_length(${table.content}) between 100 and 200`),
]);

// ---------------------------------------------------------------- settings

// one row per user, keyed by the user itself. kept out of better-auth's `user` table
// because that shape is its contract, not ours — only `bio` and `avatar` are declared to it
// as additional fields, since they are profile data rather than preferences
export const userSettings = pgTable('user_settings', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),

  keyboard: text('keyboard').$type<KeyboardName>().notNull().default(defaults.user.keyboard),

  // light or dark, and it belongs here rather than in the browser: the server puts it on
  // <html> as it renders, so a signed-in visitor never gets one frame of the other theme
  theme: text('theme').$type<Theme>().notNull().default(defaults.user.theme),

  // and which palette each of the two themes wears, for the same reason: both go on <html>
  // beside the theme before the first byte
  lightPalette: text('light_palette').$type<LightPalette>().notNull()
    .default(defaults.user.lightPalette),
  darkPalette: text('dark_palette').$type<DarkPalette>().notNull()
    .default(defaults.user.darkPalette),

  // what a speed is read out in. `locale` rather than a unit until the visitor picks one, since
  // which of the two that is depends on the language of the page they are on
  speedUnit: text('speed_unit').$type<SpeedUnit>().notNull().default(defaults.user.speedUnit),

  // no `mode`: the page you are on says which mode you are in, and a column saying it too could
  // only disagree. `typing_sessions.mode` is a different thing — a saved session's mode is not
  // derivable from anything once the page is gone
  metronomeOn: boolean('metronome_on').notNull().default(defaults.user.metronome.on),
  metronomeInterval: integer('metronome_interval')
    .notNull()
    .default(defaults.user.metronome.interval),
  metronomeVolume: integer('metronome_volume').notNull().default(defaults.user.metronome.volume),

  // how the typing line is drawn. these are flattened out of `user.line`, the way the
  // metronome's two are, because a column per setting is what a check constraint can guard —
  // a json blob would take whatever the request said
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
  // the layouts the app ships, from the one list that names them. this column is worse than
  // the drawing ones below when it is wrong: `getKeysFromKeyboard` resolves it during the
  // render itself, so a value no layout answers for is not a page that paints oddly, it is
  // every page for that account answering 500 with no way back through the ui
  check('user_settings_keyboard', oneOf(table.keyboard, KEYBOARD_NAMES)),
  // every one of these is a value in SETTING_VALUES and a class in a stylesheet, and the list
  // is read from there rather than written out again — the union that used to be repeated here
  // is derived from the same table now, so a value added to the app is a value the column will
  // take. it is refused here as well as in the controller: the two are not one guard — one is
  // what this app writes, the other is what the column is allowed to hold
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
  // the beat, whose bounds are the slider's rather than a set of names — same two numbers, one
  // place. without this the column took any integer at all, including a zero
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

// ---------------------------------------------------------------- learn

// how far through each course an account is, one row per language: each has a letter order of
// its own, and a level in one says nothing about the other. the level is deliberately not
// derived: mastery moves in both directions, so a level worked out from the scores each time
// would take a letter back off a visitor having a bad day. a level once reached is kept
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

// one row per letter the account has met. `typed` and `mistakes` are the running totals,
// `accuracy` is the recency-weighted share of touches that landed, and `timed` and `ms` are the
// same pair for how long the letter takes to reach — those five are what `mastery` is computed
// from, and it is stored rather than derived on read so a chart or a query can order by it
// without knowing the arithmetic.
//
// constants/learn.ts owns that arithmetic and both halves of the app run it: the server
// applies it here, the browser applies it optimistically. this table is the truth.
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

  // which catalogue text was typed. null for every other mode, and null again if the text
  // is ever retired — the session is still a fact about the visitor without it
  textId: integer('text_id').references(() => texts.id, { onDelete: 'set null' }),

  // the client identifies a session by its start, which is what makes the save an upsert.
  // it used to save the run it was in over and over as it went, and the upsert was what
  // kept that to one row; a session is written once at the end now, and the same ON
  // CONFLICT is what makes a double submit idempotent instead of a duplicate
  startedAt: timestamp('started_at', { withTimezone: true, precision: 3 }).notNull(),
  endedAt: timestamp('ended_at', { withTimezone: true, precision: 3 }).notNull(),
}, table => [
  unique('typing_sessions_user_started_at').on(table.userId, table.startedAt),
  // the unique above already serves every lookup by user, since `user_id` leads it. this one
  // is for the two things that read the *text*: `on delete set null` makes postgres check this
  // column for every catalogue row removed — a sequential scan per row without it, and the
  // seed's `--replace` removes the whole catalogue — and `pickText`'s NOT EXISTS asks which
  // texts an account has already been through
  index('typing_sessions_user_text').on(table.userId, table.textId),
]);

// one row per distinct character of a session, where mongo nested an array inside the
// document. this is the table the statistic page's aggregates are for: accuracy per
// character is a GROUP BY over it instead of a sum in the browser
export const presses = pgTable('presses', {
  sessionId: bigint('session_id', { mode: 'number' })
    .notNull()
    .references(() => typingSessions.id, { onDelete: 'cascade' }),

  // the character the lesson asked for, not the one that arrived. charging a typo to the
  // key that was pressed leaves the key you cannot type looking clean and blames its
  // neighbour — press_confusions below is where what arrived instead is recorded
  character: text('character').notNull(),

  // absent meant zero in the document; a column says zero
  hits: integer('hits').notNull().default(0),
  typos: integer('typos').notNull().default(0),

  // summed time-to-press for this character over the session, so the average is
  // total_ms / (hits + typos). a key typed correctly but slowly is invisible in hits and
  // typos, and it is exactly the one worth drilling next
  totalMs: integer('total_ms').notNull().default(0),
}, table => [
  primaryKey({ columns: [table.sessionId, table.character] }),
]);

// ---------------------------------------------------------------- confusions

// what arrived instead, per character the lesson asked for. `presses` can say 'm' was
// missed twelve times; only this can say eleven of them were 'n', which is the difference
// between a number on a chart and a drill worth generating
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

// ---------------------------------------------------------------- races

// one row per racer per race, and deliberately *not* a mode of `typing_sessions`: a session is
// what one person typed, where a result is where they came in a field — the place and the size
// of that field are facts about the race, and there is nowhere in a session to put them.
//
// the two are written by different halves of the app for the reason the split exists at all. the
// session comes from the client, which is the only side that saw a typo, and this comes from
// `Race.end()`, which is the only side that saw the whole field. neither can produce the other.
export const raceResults = pgTable('race_results', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),

  userId: userId(),

  // the race's own id, so the rows of one race group. not a foreign key: races live in memory
  // and are forgotten a minute after the flag, so there is no table for this to point at
  raceId: text('race_id').notNull(),

  textId: integer('text_id').references(() => texts.id, { onDelete: 'set null' }),

  // the animal they actually raced as, which is *not* derivable from the account id: the pick
  // walks past any animal already on the track, so the same visitor can be a different one
  animal: text('animal').notNull(),

  place: integer('place').notNull(),
  fieldSize: integer('field_size').notNull(),

  // milliseconds from the starting gun, and null for a racer who never reached the flag —
  // which is also what makes `progress` worth a column of its own
  timeMs: integer('time_ms'),

  // how much of the text they typed, 0 to 1. it is 1 for everyone who finished, and the only
  // thing there is to say about everyone who did not
  progress: real('progress').notNull(),

  finishedAt: timestamp('finished_at', { withTimezone: true, precision: 3 }).notNull(),
}, table => [
  // a racer has one result per race. the write is a single insert per race, so this guards
  // against a retry rather than against a race condition — and makes one possible later
  unique('race_results_user_race').on(table.userId, table.raceId),
  // nothing reads this table by text, but `on delete set null` does: without it, removing one
  // catalogue row scans every result ever recorded
  index('race_results_text_id').on(table.textId),
  check('race_results_place', sql`${table.place} between 1 and ${table.fieldSize}`),
  check('race_results_progress', sql`${table.progress} between 0 and 1`),
]);
