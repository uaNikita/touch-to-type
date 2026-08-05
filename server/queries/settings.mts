// the settings row, and the whitelists that guard it.
//
// both controllers this replaced wrote whatever arrived: `user.set(body)` in user/controller
// and `user.set({ modes: { syllable: body } })` in the syllable one. mongoose assigns every
// schema path present in that object, so the request body reached fields no settings form
// owns — `email` and `active` among them. the two `pick` lists below are the point of this
// module as much as the queries are: a field is writable because it is named here.

import { eq } from 'drizzle-orm';

import db from '../database.mts';
import { userSettings } from '../schema.mts';

import type { SyllableMode } from '../../constants/defaultState.ts';

type Settings = typeof userSettings.$inferSelect;

// what /user/settings may change. `mode` was here and is not a setting: the url says which mode
// you are in, and the column that mirrored it is gone
export interface SettingsPatch {
  keyboard?: string;
  metronomeOn?: boolean;
  metronomeInterval?: number;
}

// what /syllable may change
export interface SyllablePatch {
  syllableMode?: SyllableMode;
  fingersMaxLettersInWord?: number;
  fingersSetSize?: number | null;
  freeMaxLettersInWord?: number;
  freeLetters?: string[] | null;
}

const pick = <T extends object>(source: T, keys: readonly (keyof T)[]) => {
  const out: Partial<T> = {};

  keys.forEach(key => {
    if (source[key] !== undefined) {
      out[key] = source[key];
    }
  });

  return out;
};

const SETTINGS_KEYS = [
  'keyboard', 'metronomeOn', 'metronomeInterval',
] as const satisfies readonly (keyof SettingsPatch)[];

const SYLLABLE_KEYS = [
  'syllableMode',
  'fingersMaxLettersInWord',
  'fingersSetSize',
  'freeMaxLettersInWord',
  'freeLetters',
] as const satisfies readonly (keyof SyllablePatch)[];

export const getSettings = async (userId: string): Promise<Settings | undefined> => {
  const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, userId));

  return row;
};

// every column but the key has a default, so this is the row a new account starts with. the
// two demo texts the old schema defaulted `entities` to are a separate concern — seeding rows
// in `texts` is the caller's job, not a column default
export const createSettings = async (userId: string): Promise<Settings> => {
  const [row] = await db
    .insert(userSettings)
    .values({ userId })
    .onConflictDoNothing()
    .returning();

  return row ?? await getSettings(userId) as Settings;
};

const update = async (userId: string, patch: object) => {
  if (!Object.keys(patch).length) {
    return getSettings(userId);
  }

  const [row] = await db
    .update(userSettings)
    .set(patch)
    .where(eq(userSettings.userId, userId))
    .returning();

  return row;
};

export const updateSettings = (userId: string, patch: SettingsPatch) => (
  update(userId, pick(patch, SETTINGS_KEYS))
);

export const updateSyllableOptions = (userId: string, patch: SyllablePatch) => (
  update(userId, pick(patch, SYLLABLE_KEYS))
);
