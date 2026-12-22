// the settings row, and the whitelist that guards it.
//
// the `pick` list below is the point of this module as much as the queries are: a field is
// writable because it is named here, so a request body cannot reach a field no settings form
// owns. the learn mode's level and letter scores are progress rather than settings, and live in
// server/queries/learn.mts

import { and, eq } from 'drizzle-orm';

import db from '../database.mts';
import { userSettings } from '../schema.mts';

import type {
  DarkPalette, KeypadSettings, LightPalette, LineSettings, Theme,
} from '../../constants/defaultState.ts';
import type { KeyboardName } from '../../constants/languages/types.ts';

type Settings = typeof userSettings.$inferSelect;

// what /user/settings may change
export interface SettingsPatch {
  keyboard?: KeyboardName;
  theme?: Theme;
  lightPalette?: LightPalette;
  darkPalette?: DarkPalette;
  metronomeOn?: boolean;
  metronomeInterval?: number;
  lineFont?: LineSettings['font'];
  lineWeight?: LineSettings['weight'];
  lineWhitespace?: boolean;
  lineWhitespaceMark?: LineSettings['whitespaceMark'];
  lineCaret?: LineSettings['caret'];
  lineCaretMovement?: LineSettings['caretMovement'];
  keypadDesign?: KeypadSettings['design'];
  keypadLabels?: boolean;
  keypadFingerColours?: boolean;
  keypadNextKey?: boolean;
  keypadSound?: boolean;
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
  'keyboard', 'theme', 'lightPalette', 'darkPalette', 'metronomeOn', 'metronomeInterval',
  'lineFont', 'lineWeight', 'lineWhitespace', 'lineWhitespaceMark', 'lineCaret',
  'lineCaretMovement',
  'keypadDesign', 'keypadLabels', 'keypadFingerColours', 'keypadNextKey', 'keypadSound',
] as const satisfies readonly (keyof SettingsPatch)[];

export const getSettings = async (userId: string): Promise<Settings | undefined> => {
  const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, userId));

  return row;
};

// every column but the key has a default, so this is the row a new account starts with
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

// the patch, written only if the row still holds every value in `from` — and whether it was. one
// statement, so nothing can be saved between the check and the write. what carries a browser's
// settings into an account, which must never overwrite a choice the account has made
export const updateSettingsFrom = async (
  userId: string,
  from: SettingsPatch,
  patch: SettingsPatch,
): Promise<boolean> => {
  const fields = pick(patch, SETTINGS_KEYS);

  if (!Object.keys(fields).length) {
    return false;
  }

  const still = Object.entries(pick(from, SETTINGS_KEYS)).map(([key, value]) => (
    eq(userSettings[key as keyof SettingsPatch], value)
  ));

  const rows = await db
    .update(userSettings)
    .set(fields)
    .where(and(eq(userSettings.userId, userId), ...still))
    .returning({ userId: userSettings.userId });

  return rows.length > 0;
};
