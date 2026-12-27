// GET /api/user is what the store hydrates from, and PATCH /api/user is the settings form.
// POST /api/user/carry goes the other way from GET: what a browser kept before its visitor had an
// account, taken into the account.
//
// the payload is shaped like the store's slices rather than like the tables, so the client can
// hand each branch straight to its set<Slice>State with no reshaping in between.
//
// it carries neither the statistic nor the texts: the statistic page's loader sums its own rows,
// and the catalogue belongs to nobody, so a route loader reads it out of queries/texts.mts.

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

// a row exists for every account from signup on, but an account that predates the settings
// table — or one whose row was never written — should hydrate rather than 500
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
    // a column with no constraint behind it, so an id the table has since dropped is read as
    // no picture rather than handed to the header to draw a broken image
    avatar: isAvatar(authUser.avatar) ? authUser.avatar : null,
    keyboard: settings.keyboard,
    theme: settings.theme,
    lightPalette: settings.lightPalette,
    darkPalette: settings.darkPalette,
    speedUnit: settings.speedUnit,
    // the columns are flat and the store is not, so the two nested branches are built back up
    // here. it is the one place that mapping is written down in this direction — `patch` below
    // is the other way round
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

// exported because the ssr render needs exactly this and has no request to make it with:
// server/hydrateStore.mts calls it straight after reading the session.
//
// the learn progress rides down with the settings rather than being asked for separately: the
// page draws the level and every letter's score above the lesson, so a render that did not
// have it would draw an empty curriculum and then jump. the last runs of each mode ride along
// for the same reason: the arrows beside the figures are read from them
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

// absent means "not being changed", so only a value that is actually there is checked
const allowed = (field: keyof typeof SETTING_VALUES, value: unknown) => (
  value === undefined || (SETTING_VALUES[field] as readonly unknown[]).includes(value)
);

const isFlag = (value: unknown) => value === undefined || typeof value === 'boolean';

const FLAGS = [
  'metronomeOn', 'lineWhitespace', 'keypadLabels', 'keypadFingerColours', 'keypadNextKey',
  'keypadSound', 'keypadMissSound',
] as const satisfies readonly (keyof SettingsPatch)[];

// the settings a slider makes, each within the bounds the slider offers
const RANGES = {
  metronomeInterval: [METRONOME_MIN_MS, METRONOME_MAX_MS],
  metronomeVolume: [VOLUME_MIN, VOLUME_MAX],
  keypadVolume: [VOLUME_MIN, VOLUME_MAX],
} as const satisfies Partial<Record<keyof SettingsPatch, readonly [number, number]>>;

const RANGED = Object.keys(RANGES) as (keyof typeof RANGES)[];

const inRange = (field: keyof typeof RANGES, value: unknown) => {
  const [min, max] = RANGES[field];

  return value === undefined || (
    Number.isInteger(value) && (value as number) >= min && (value as number) <= max
  );
};

// whether one column could hold this value — what `patch` refuses a request over, and what
// `carry` leaves a setting behind over
const fits = (field: string, value: unknown) => {
  if (field === 'keyboard') {
    return value === undefined || isKeyboardName(value);
  }

  if (field in RANGES) {
    return inRange(field as keyof typeof RANGES, value);
  }

  if ((FLAGS as readonly string[]).includes(field)) {
    return isFlag(value);
  }

  return field in SETTING_VALUES && allowed(field as keyof typeof SETTING_VALUES, value);
};

// the settings in the store's shape, as a request carries them
type Chosen = 'keyboard' | 'theme' | 'lightPalette' | 'darkPalette' | 'speedUnit';

type SettingsBody = Partial<Pick<UserState, Chosen>> & {
  metronome?: Partial<Metronome>;
  line?: Partial<LineSettings>;
  keypad?: Partial<KeypadSettings>;
};

// the domain shape — nested metronome and all — flattened to the columns. it is the one place that
// mapping is written down in this direction; `payload` above is the other way round. reading only
// these paths is the first of the two whitelists; queries/settings picks again over the column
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

// what a row holds while its account has chosen nothing: the columns' own defaults are these same
// values (server/schema.mts), but for the layout, which is the one the language the account was
// made in opens on (server/auth.mts) — and so may be any of them. an account that has chosen one
// of those layouts and nothing else is therefore one a browser's copy can still settle, as an
// account that had chosen the english one was before there was more than one
const UNTOUCHED: SettingsBaseline = {
  ...flatten(defaults.user),
  keyboard: Object.values(DEFAULT_KEYBOARD),
};

// the form sends the domain shape, so the flattening to columns happens here.
//
// **and the values are checked as well as the keys.** every one of these is a union in
// constants/defaultState and a class in a stylesheet, so the database refuses anything else —
// but a constraint violation reaches the browser as a 500 with the generic message, which is
// the wrong answer to a request that was simply wrong
const patch: SessionHandler = (req, res, next) => {
  const settings = flatten(req.body ?? {});
  const { keyboard } = settings;

  // the layout is the one whose list lives elsewhere, and the one worth naming in its own
  // message: `getKeysFromKeyboard` resolves it during the render, so a value no layout answers
  // for is not a page that paints oddly — it is every page for that account answering 500
  if (keyboard !== undefined && !isKeyboardName(keyboard)) {
    next(new APIError({
      message: 'That is not a keyboard layout this app ships',
      status: 400,
    }));

    return;
  }

  const bad = (Object.keys(SETTING_VALUES) as (keyof typeof SETTING_VALUES)[])
    .find(field => !allowed(field, settings[field]));

  if (bad) {
    next(new APIError({
      message: `${bad} has to be one of: ${SETTING_VALUES[bad].join(', ')}`,
      status: 400,
    }));

    return;
  }

  // the switches and the sliders are not unions, but each is still a value a column has to hold
  if (
    FLAGS.some(field => !isFlag(settings[field]))
    || RANGED.some(field => !inRange(field, settings[field]))
  ) {
    next(new APIError({
      message: 'A setting arrived with a value it cannot hold',
      status: 400,
    }));

    return;
  }

  updateSettings(req.authUser!.id, settings)
    .then(() => res.json('OK'))
    .catch(next);
};

// what a browser kept before its visitor had an account — the decoded anonymous state, settings
// and every course — taken into the account, but only into what the account has not made its own
// yet: a course it has no row for, and settings still as the account started (`UNTOUCHED`). the
// browser offers it on every signed-in page that finds a copy (`carryOver` in store/bootstrap.ts),
// so taking it twice has to take nothing, and an account that has been used is never overwritten
// by whatever a browser it signs into happened to keep. answers with whether anything was taken.
//
// the level comes from the browser here, which POST /api/learn never accepts. but an anonymous
// visitor's progress is worked out in the browser and nowhere else, so the copy was theirs either
// way, and the most a forged one buys is a level its owner did not earn, in a course only they
// see. it is checked all the same (`keptCourse`), since every later lesson is folded into it.
//
// a part that does not pass is left behind rather than refusing the rest: the copy can be older
// than the rules it is read under, and a palette since retired should not cost anybody their
// letters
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

  // whether anything is taken is the row's to say rather than a comparison with the defaults here:
  // an account made on /ru starts on the russian layout, and an english one in the copy is a change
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
