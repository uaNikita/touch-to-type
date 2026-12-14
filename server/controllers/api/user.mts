// GET /api/user is what the store hydrates from, and PATCH /api/user is the settings form.
//
// the payload is shaped like the store's slices rather than like the tables, so the client can
// hand each branch straight to its set<Slice>State with no reshaping in between — the old
// /user answered a mongoose document and the client picked it apart.
//
// what it no longer carries is `statistic`. that used to be every session the visitor had ever
// typed with every keystroke of each, sent on every page render; it lives at /api/statistic now,
// aggregated and filtered there.
//
// `text` left for a different reason. the texts were the visitor's own, so they had to arrive
// with the account; the catalogue belongs to nobody, so it is the same rows for every visitor
// and a route loader reads them straight out of queries/texts.mts. what is left of the text
// mode in the store — which text is being typed and how far in — is a run in progress, and a
// run does not survive the page it happens on.

import express from 'express';
import { status as httpStatus } from 'http-status';

import { getLearnProgress } from '../../queries/learn.mts';
import { getRecentRuns } from '../../queries/statistic.mts';
import { createSettings, getSettings, updateSettings } from '../../queries/settings.mts';
import APIError from '../../utils/APIError.mts';
import authenticate from './authenticate.mts';
import rateLimit from './rateLimit.mts';

import { isKeyboardName } from '../../../constants/languages/types.ts';
import {
  METRONOME_MAX_MS,
  METRONOME_MIN_MS,
  SETTING_VALUES,
} from '../../../constants/defaultState.ts';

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
    keyboard: settings.keyboard,
    theme: settings.theme,
    lightPalette: settings.lightPalette,
    darkPalette: settings.darkPalette,
    // the columns are flat and the store is not, so the two nested branches are built back up
    // here. it is the one place that mapping is written down in this direction — `patch` below
    // is the other way round
    line: {
      font: settings.lineFont,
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
      sound: settings.keypadSound,
    },
    metronome: {
      on: settings.metronomeOn,
      interval: settings.metronomeInterval,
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

// the form sends the domain shape — nested metronome and all — so the flattening to columns
// happens here. reading only these paths is the first of the two whitelists; queries/settings
// picks again over the column names.
//
// **and the values are checked as well as the keys.** every one of these is a union in
// constants/defaultState and a class in a stylesheet, so the database refuses anything else —
// but a constraint violation reaches the browser as a 500 with the generic message, which is
// the wrong answer to a request that was simply wrong. only `keyboard` used to be checked here,
// on exactly that reasoning, and the reasoning covers all of them
const patch: SessionHandler = (req, res, next) => {
  const {
    keyboard, theme, lightPalette, darkPalette, metronome, line, keypad,
  } = req.body ?? {};

  const settings = {
    keyboard,
    theme,
    lightPalette,
    darkPalette,
    metronomeOn: metronome?.on,
    metronomeInterval: metronome?.interval,
    lineFont: line?.font,
    lineWeight: line?.weight,
    lineWhitespace: line?.whitespace,
    lineWhitespaceMark: line?.whitespaceMark,
    lineCaret: line?.caret,
    lineCaretMovement: line?.caretMovement,
    keypadDesign: keypad?.design,
    keypadLabels: keypad?.labels,
    keypadFingerColours: keypad?.fingerColours,
    keypadNextKey: keypad?.nextKey,
    keypadSound: keypad?.sound,
  };

  // the layout is the one whose list lives elsewhere, and the one worth naming in its own
  // message: `getKeysFromKeyboard` resolves it during the render, so a value no layout answers
  // for is not a page that paints oddly — it is every page for that account answering 500
  if (keyboard !== undefined && !isKeyboardName(keyboard)) {
    next(new APIError({
      message: 'That is not a keyboard layout this app ships',
      status: httpStatus.BAD_REQUEST,
    }));

    return;
  }

  const bad = (Object.keys(SETTING_VALUES) as (keyof typeof SETTING_VALUES)[])
    .find(field => !allowed(field, settings[field]));

  if (bad) {
    next(new APIError({
      message: `${bad} has to be one of: ${SETTING_VALUES[bad].join(', ')}`,
      status: httpStatus.BAD_REQUEST,
    }));

    return;
  }

  // the metronome is not a union but it is still a value a column has to hold: the interval is
  // milliseconds between beats, and the bounds are the ones the slider offers
  if (
    !isFlag(settings.metronomeOn)
    || !isFlag(settings.lineWhitespace)
    || !isFlag(settings.keypadLabels)
    || !isFlag(settings.keypadFingerColours)
    || !isFlag(settings.keypadNextKey)
    || !isFlag(settings.keypadSound)
    || (settings.metronomeInterval !== undefined
      && !(Number.isInteger(settings.metronomeInterval)
        && settings.metronomeInterval >= METRONOME_MIN_MS
        && settings.metronomeInterval <= METRONOME_MAX_MS))
  ) {
    next(new APIError({
      message: 'A setting arrived with a value it cannot hold',
      status: httpStatus.BAD_REQUEST,
    }));

    return;
  }

  updateSettings(req.authUser!.id, settings)
    .then(() => res.json(httpStatus[200]))
    .catch(next);
};

const router = express.Router();

router.get('/', authenticate, get);
router.patch('/', authenticate, rateLimit, patch);

export default router;
