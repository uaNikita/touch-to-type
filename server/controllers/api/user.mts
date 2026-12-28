// GET /api/user is what the store hydrates from, PATCH is the settings form, and POST /carry takes
// what a browser kept before its visitor had an account.
//
// the payload is shaped like the store's slices rather than like the tables, so the client can hand
// each branch straight over. the statistic and the texts are not in it: route loaders read those
// out of queries/

import express from 'express';
import * as _ from 'lodash-es';

import { carryLearnProgress, getLearnProgress } from '../../queries/learn.mts';
import { getRecentRuns } from '../../queries/statistic.mts';
import {
  createSettings, getSettings, updateSettings, updateSettingsFrom,
} from '../../queries/settings.mts';
import type { SettingsBaseline, SettingsPatch } from '../../queries/settings.mts';
import APIError from '../../utils/APIError.mts';
import authenticate from './authenticate.mts';
import rateLimit from './rateLimit.mts';

import { isAvatar } from '../../../constants/avatars.ts';
import { isKeyboardName, LANGUAGE_NAMES } from '../../../constants/languages/types.ts';
import {
  defaults,
  METRONOME_MAX_MS,
  METRONOME_MIN_MS,
  SETTING_VALUES,
  VOLUME_MAX,
  VOLUME_MIN,
} from '../../../constants/defaultState.ts';
import type {
  KeypadSettings, LineSettings, Metronome, UserState,
} from '../../../constants/defaultState.ts';
import { keptCourse } from '../../../constants/learn.ts';
import { DEFAULT_KEYBOARD } from '../../../utils/locale.ts';

import type { SessionHandler, SessionUser } from '../../types.mts';
import type { ProgressByLanguage } from '../../../constants/learn.ts';
import { HISTORY_RUNS } from '../../../constants/metrics.ts';
import type { Run } from '../../../constants/metrics.ts';

type Settings = Awaited<ReturnType<typeof getSettings>>;

// signup writes the row, but an account older than the table should hydrate rather than 500
const settingsFor = async (userId: string) => (
  await getSettings(userId) ?? await createSettings(userId)
);

const payload = (
  authUser: SessionUser,
  settings: NonNullable<Settings>,
  learn: ProgressByLanguage,
  history: Record<'learn' | 'practice', Run[]>,
) => ({
  user: {
    id: authUser.id,
    email: authUser.email,
    name: authUser.name,
    bio: authUser.bio ?? null,
    // the column has no constraint, so an id the table has since dropped is read as no picture
    // rather than drawn as a broken image
    avatar: isAvatar(authUser.avatar) ? authUser.avatar : null,
    keyboard: settings.keyboard,
    theme: settings.theme,
    lightPalette: settings.lightPalette,
    darkPalette: settings.darkPalette,
    speedUnit: settings.speedUnit,
    // the columns are flat and the store is not. `flatten` below is the way back
    line: {
      font: settings.lineFont,
      size: settings.lineSize,
      weight: settings.lineWeight,
      whitespace: settings.lineWhitespace,
      whitespaceMark: settings.lineWhitespaceMark,
      caret: settings.lineCaret,
      caretMovement: settings.lineCaretMovement,
    },
    keypad: {
      design: settings.keypadDesign,
      labels: settings.keypadLabels,
      fingerColours: settings.keypadFingerColours,
      nextKey: settings.keypadNextKey,
      board: settings.keypadBoard,
      sound: settings.keypadSound,
      missSound: settings.keypadMissSound,
      volume: settings.keypadVolume,
    },
    metronome: {
      on: settings.metronomeOn,
      interval: settings.metronomeInterval,
      volume: settings.metronomeVolume,
    },
  },
  learn,
  history,
});

// exported for the ssr render, which has no request to make it with (server/hydrateStore.mts). the
// progress and the last runs ride along because the page draws both: a render without them would
// draw an empty course and then jump
export const hydrationPayload = async (authUser: SessionUser) => {
  const [settings, learn, learnRuns, practiceRuns] = await Promise.all([
    settingsFor(authUser.id),
    getLearnProgress(authUser.id),
    getRecentRuns(authUser.id, 'learn', HISTORY_RUNS),
    getRecentRuns(authUser.id, 'practice', HISTORY_RUNS),
  ]);

  return payload(authUser, settings, learn, { learn: learnRuns, practice: practiceRuns });
};

const get: SessionHandler = (req, res, next) => {
  hydrationPayload(req.authUser!)
    .then(body => res.json(body))
    .catch(next);
};

// the settings a slider makes, each within the bounds the slider offers
const RANGES = {
  metronomeInterval: [METRONOME_MIN_MS, METRONOME_MAX_MS],
  metronomeVolume: [VOLUME_MIN, VOLUME_MAX],
  keypadVolume: [VOLUME_MIN, VOLUME_MAX],
} as const satisfies Partial<Record<keyof SettingsPatch, readonly [number, number]>>;

// whether one column could hold this value. absent means "not being changed", so it always fits,
// and a column in none of the lists is a switch
const fits = (field: string, value: unknown) => {
  if (value === undefined) {
    return true;
  }

  if (field === 'keyboard') {
    return isKeyboardName(value);
  }

  if (field in RANGES) {
    const [min, max] = RANGES[field as keyof typeof RANGES];

    return Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
  }

  if (field in SETTING_VALUES) {
    const allowed: readonly unknown[] = SETTING_VALUES[field as keyof typeof SETTING_VALUES];

    return allowed.includes(value);
  }

  return typeof value === 'boolean';
};

// the settings in the store's shape, as a request carries them
type Chosen = 'keyboard' | 'theme' | 'lightPalette' | 'darkPalette' | 'speedUnit';

type SettingsBody = Partial<Pick<UserState, Chosen>> & {
  metronome?: Partial<Metronome>;
  line?: Partial<LineSettings>;
  keypad?: Partial<KeypadSettings>;
};

// the store's shape flattened to the columns; `payload` above is the other way round. reading only
// these paths is the first of two whitelists, and queries/settings picks again over the column
// names
const flatten = ({
  keyboard, theme, lightPalette, darkPalette, speedUnit, metronome, line, keypad,
}: SettingsBody): SettingsPatch => ({
  keyboard,
  theme,
  lightPalette,
  darkPalette,
  speedUnit,
  metronomeOn: metronome?.on,
  metronomeInterval: metronome?.interval,
  metronomeVolume: metronome?.volume,
  lineFont: line?.font,
  lineSize: line?.size,
  lineWeight: line?.weight,
  lineWhitespace: line?.whitespace,
  lineWhitespaceMark: line?.whitespaceMark,
  lineCaret: line?.caret,
  lineCaretMovement: line?.caretMovement,
  keypadDesign: keypad?.design,
  keypadLabels: keypad?.labels,
  keypadFingerColours: keypad?.fingerColours,
  keypadNextKey: keypad?.nextKey,
  keypadBoard: keypad?.board,
  keypadSound: keypad?.sound,
  keypadMissSound: keypad?.missSound,
  keypadVolume: keypad?.volume,
});

// what a row holds while its account has chosen nothing: the columns' own defaults, but for the
// layout, which is the one of the language the account was made in (server/auth.mts) and so may be
// any of these
const UNTOUCHED: SettingsBaseline = {
  ...flatten(defaults.user),
  keyboard: Object.values(DEFAULT_KEYBOARD),
};

// **the values are checked as well as the keys.** the database refuses a bad one too, but as a 500
// with the generic message, which is the wrong answer to a request that was simply wrong
const patch: SessionHandler = (req, res, next) => {
  const settings = flatten(req.body ?? {});

  const refused = Object.entries(settings).find(([field, value]) => !fits(field, value));

  if (refused) {
    next(new APIError({
      message: `${refused[0]} cannot hold that value`,
      status: 400,
    }));

    return;
  }

  updateSettings(req.authUser!.id, settings)
    .then(() => res.json('OK'))
    .catch(next);
};

// takes what a browser kept into the account, but only where the account has not made its own yet:
// a course it has no row for, and settings still as it started (`UNTOUCHED`). the browser offers it
// on every signed-in page that finds a copy (`carryOver` in store/bootstrap.ts), so taking it twice
// has to take nothing. answers with whether anything was taken.
//
// the level comes from the browser here, which POST /api/learn never accepts. an anonymous
// visitor's progress was the browser's either way, and the most a forged one buys is a level its
// owner did not earn, in a course only they see. `keptCourse` checks it all the same, since every
// later lesson is folded into it.
//
// a part that does not pass is left behind rather than refusing the rest: a palette since retired
// should not cost anybody their letters
const carry: SessionHandler = (req, res, next) => {
  const { user, learn } = req.body ?? {};
  const kept = learn?.progress ?? {};

  const courses: Partial<ProgressByLanguage> = {};

  LANGUAGE_NAMES.forEach(language => {
    const course = keptCourse(kept[language], language);

    if (course) {
      courses[language] = course;
    }
  });

  // whether anything is taken is the row's to say, not a comparison with the defaults: an account
  // made on /ru starts on the russian layout, and an english one in the copy is a change
  const settings = _.pickBy(
    flatten(_.isPlainObject(user) ? user : {}),
    (value, field) => value !== undefined && fits(field, value),
  );

  const { id } = req.authUser!;

  Promise.all([carryLearnProgress(id, courses), updateSettingsFrom(id, UNTOUCHED, settings)])
    .then(([languages, settled]) => res.json({ carried: languages.length > 0 || settled }))
    .catch(next);
};

const router = express.Router();

router.get('/', authenticate, get);
router.patch('/', authenticate, rateLimit, patch);
router.post('/carry', authenticate, rateLimit, carry);

export default router;
