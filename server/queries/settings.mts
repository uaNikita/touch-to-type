// the settings row, and the whitelist that guards it: a field is writable because SETTINGS_KEYS
// names it, so a request body cannot reach a field no settings form owns

import {
  and, eq, inArray, ne, or,
} from 'drizzle-orm';

import db from '../database.mts';
import { userSettings } from '../schema.mts';

import type {
  DarkPalette, KeypadSettings, LightPalette, LineSettings, SpeedUnit, Theme,
} from '../../constants/defaultState.ts';
import type { KeyboardName } from '../../constants/languages/types.ts';

type Settings = typeof userSettings.$inferSelect;

// what PATCH /api/user may change
export interface SettingsPatch {
  keyboard?: KeyboardName;
  theme?: Theme;
  lightPalette?: LightPalette;
  darkPalette?: DarkPalette;
  speedUnit?: SpeedUnit;
  metronomeOn?: boolean;
  metronomeInterval?: number;
  metronomeVolume?: number;
  lineFont?: LineSettings['font'];
  lineSize?: LineSettings['size'];
  lineWeight?: LineSettings['weight'];
  lineWhitespace?: boolean;
  lineWhitespaceMark?: LineSettings['whitespaceMark'];
  lineCaret?: LineSettings['caret'];
  lineCaretMovement?: LineSettings['caretMovement'];
  keypadDesign?: KeypadSettings['design'];
  keypadLabels?: boolean;
  keypadFingerColours?: boolean;
  keypadNextKey?: boolean;
  keypadBoard?: KeypadSettings['board'];
  keypadSound?: boolean;
  keypadMissSound?: boolean;
  keypadVolume?: number;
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
  'keyboard', 'theme', 'lightPalette', 'darkPalette', 'speedUnit',
  'metronomeOn', 'metronomeInterval', 'metronomeVolume',
  'lineFont', 'lineSize', 'lineWeight', 'lineWhitespace', 'lineWhitespaceMark', 'lineCaret',
  'lineCaretMovement',
  'keypadDesign', 'keypadLabels', 'keypadFingerColours', 'keypadNextKey', 'keypadBoard',
  'keypadSound', 'keypadMissSound', 'keypadVolume',
] as const satisfies readonly (keyof SettingsPatch)[];

export const getSettings = async (userId: string): Promise<Settings | undefined> => {
  const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, userId));

  return row;
};

// every column but the key has a default, so this is the row a new account starts with, on the
// layout given when there is one
export const createSettings = async (
  userId: string,
  keyboard?: KeyboardName,
): Promise<Settings> => {
  const [row] = await db
    .insert(userSettings)
    .values({ userId, keyboard })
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

// a value for each column, or a list of the values it may hold
export type SettingsBaseline = {
  [K in keyof SettingsPatch]?: SettingsPatch[K] | NonNullable<SettingsPatch[K]>[];
};

// writes the patch only if the row still holds what `from` says and the patch would change it, and
// answers whether it did. one statement, so nothing can be saved between the check and the write: a
// browser's settings must never overwrite a choice the account has made
export const updateSettingsFrom = async (
  userId: string,
  from: SettingsBaseline,
  patch: SettingsPatch,
): Promise<boolean> => {
  const fields = pick(patch, SETTINGS_KEYS);

  if (!Object.keys(fields).length) {
    return false;
  }

  const column = (key: string) => userSettings[key as keyof SettingsPatch];

  const still = Object.entries(pick(from, SETTINGS_KEYS)).map(([key, value]) => (
    Array.isArray(value) ? inArray(column(key), value) : eq(column(key), value)
  ));

  const changes = Object.entries(fields).map(([key, value]) => ne(column(key), value));

  const rows = await db
    .update(userSettings)
    .set(fields)
    .where(and(eq(userSettings.userId, userId), ...still, or(...changes)))
    .returning({ userId: userSettings.userId });

  return rows.length > 0;
};
