// an anonymous visitor's state, kept in two places by what the server needs of it. the cookie
// rides on every request, which is what lets the server hydrate the store from it before the
// first byte: the settings, each course's level and whether its exam is passed, and where the
// advice has got to — a few hundred bytes however many languages there are. the letter scores
// are local storage's (`LETTERS`), because they grow with every course and a render can do
// without them: the lesson the server deals is not weighted by them, and the browser puts them
// back once the page is its own (`restoreLetters` in store/bootstrap.ts).
//
// they were in the cookie, and three finished courses came to ~4.3 kB compressed, past the 4 kB
// a browser stores; a cookie per course would have bought a few languages more, at a cost on
// every request the page makes. `get` and `set` still speak of the whole state, so nothing
// outside this module knows there are two.
//
// the cookie is compressed rather than plain, because uri-encoding json inflates it

import Cookies from 'js-cookie';
import LZString from 'lz-string';
import _ from 'lodash';

import { ANONYMOUS_STATE, browserAttributes } from 'constants/cookies';
import { defaults } from 'constants/defaultState';
import { isKeyboardName } from 'constants/languages/types';
import type { LanguageName } from 'constants/languages/types';
import { rescoreProgress } from 'constants/learn';
import type { LetterMastery } from 'constants/learn';

// a slice of the store, kept opaque here: this module only compresses whatever it is
// handed, and the store is what knows the shape
type TempState = Record<string, unknown>;

// what the app writes, and so all the two places are allowed to bring back: the settings, the
// learn progress in every course, and the advice's count. that count is a number once a lesson
// is finished, where `defaults` holds null for not counted yet, so the shape says so itself
const WRITTEN = {
  user: _.pick(defaults.user, [
    'keyboard', 'theme', 'lightPalette', 'darkPalette', 'metronome', 'line', 'keypad',
  ]),
  learn: { ..._.pick(defaults.learn, ['progress']), tip: 0 },
};

// the local storage key the letter scores are kept under, as `{ [language]: letters }`. never
// read by the server, which is why it is here rather than in constants/cookies.ts
export const LETTERS = 'tt_anonymous_letters';

// learn had one course before it had one per language, and a cookie written then holds that
// course's level and letters straight under `learn`. they were english's, so that is where they
// go — the next lesson writes the new shape back
const upgraded = (state: TempState): TempState => {
  if (!_.isPlainObject(state.learn)) {
    return state;
  }

  const learn = state.learn as TempState;

  return 'progress' in learn || !('level' in learn || 'letters' in learn)
    ? state
    : { ...state, learn: { progress: { english: _.pick(learn, ['level', 'letters']) } } };
};

// each course the cookie holds, as `fit` has left it: an object per language
const coursesIn = (state: TempState) => Object.values(
  ((state.learn as TempState | undefined)?.progress ?? {}) as Record<string, TempState>,
);

// the letter scores local storage keeps, put back on the courses the cookie holds. a course the
// cookie still carries letters for keeps those: only a version from before the split wrote them
// there, and a tab still running it wrote them later than anything here. a course the cookie does
// not hold has no level to go with its letters, so they are left out — the cookie is the anchor
const withLetters = (state: TempState, stored: unknown): TempState => {
  const progress = (state.learn as TempState | undefined)?.progress;

  if (!_.isPlainObject(stored) || !_.isPlainObject(progress)) {
    return state;
  }

  _.forEach(progress as Record<string, unknown>, (course, language) => {
    const letters = (stored as Record<string, unknown>)[language];

    if (_.isPlainObject(course) && !('letters' in (course as object)) && letters !== undefined) {
      (course as TempState).letters = letters;
    }
  });

  return state;
};

// a letter's fields in the order a row lists them, `mastery` left out since `rescore` works it out
// again on every read. one release wrote the cookie's letters as rows where the objects would not
// have fitted, and a cookie it wrote still reads
const LETTER_FIELDS = ['character', 'typed', 'mistakes', 'accuracy', 'timed', 'ms'] as const;

// rows back into letters, before anything checks them; objects pass through as they are. a letter
// saved before the reach was timed has no pair, which a row writes as nulls, and those are dropped
// so that it reads as it did
const unpacked = (state: TempState): TempState => {
  const progress = (state.learn as TempState | null | undefined)?.progress;

  if (_.isPlainObject(progress)) {
    _.forEach(progress as Record<string, unknown>, course => {
      const letters = (course as TempState | null)?.letters;

      if (_.isPlainObject(course) && Array.isArray(letters)) {
        (course as TempState).letters = letters.map(letter => (
          Array.isArray(letter) ? _.omitBy(_.zipObject(LETTER_FIELDS, letter), _.isNil) : letter
        ));
      }
    });
  }

  return state;
};

// a value is kept only where it has the type `defaults` has at the same path. the top level
// being an object was all that was checked, so `user: null` or `letters: "x"` was merged over
// defaults whole — and a render reading a field of it is every page answering 500
const fit = (value: unknown, shape: unknown): unknown => {
  if (_.isPlainObject(shape)) {
    if (!_.isPlainObject(value)) {
      return undefined;
    }

    const fitted = _.mapValues(
      _.pick(value as object, Object.keys(shape as object)),
      (field, key) => fit(field, (shape as Record<string, unknown>)[key]),
    );

    return _.omitBy(fitted, _.isUndefined);
  }

  if (Array.isArray(shape)) {
    return Array.isArray(value) ? value : undefined;
  }

  return typeof value === typeof shape ? value : undefined;
};

// the reach's pair came later, so a cookie written before it has neither — which `reachOf` reads
// as not timed yet. present, it is both halves, and neither below zero: half a pair or a negative
// time scores NaN or less than nothing, and a NaN written back is a null that would throw every
// letter away on the next read
const isLetter = (letter: unknown) => {
  if (!_.isPlainObject(letter)) {
    return false;
  }

  const fields = letter as Record<string, unknown>;
  const reach = [fields.timed, fields.ms];

  return typeof fields.character === 'string'
    && ['typed', 'mistakes', 'accuracy'].every(key => Number.isFinite(fields[key]))
    && (reach.every(value => value === undefined)
      || reach.every(value => typeof value === 'number' && Number.isFinite(value) && value >= 0));
};

// two that the types alone do not catch, and both would be a 500: a layout nobody ships is
// resolved during the render, and a letter is read field by field above every lesson
const sane = (state: TempState): TempState => {
  const user = state.user as TempState | undefined;

  if (user && !isKeyboardName(user.keyboard)) {
    delete user.keyboard;
  }

  coursesIn(state).forEach(course => {
    if (!(course.letters as unknown[] | undefined ?? []).every(isLetter)) {
      delete course.letters;
    }
  });

  return state;
};

// a progress the cookie kept may have been worked out under older rules — see `rescoreProgress`.
// `fit` has already left only the courses `defaults` has, so a key here is a language
const current = (state: TempState): TempState => {
  const progress = (state.learn as TempState | undefined)?.progress as Record<string, TempState>;

  _.forEach(progress, (course, language) => {
    if (course.letters) {
      const { level, letters } = rescoreProgress({
        level: (course.level as number | undefined) ?? 1,
        letters: course.letters as LetterMastery[],
      }, language as LanguageName);

      Object.assign(course, { level, letters });
    }
  });

  return state;
};

// what the cookie decompresses to, with the letters local storage kept put back on it, or null for
// anything that is not a json object. **a cookie this module did not write is a visitor's own to
// send**, so nothing that reads one may throw: it arrives on every request and with every save,
// and three things can go wrong. LZString answers null for a string it did not compress, and
// `JSON.parse(null)` is `null` rather than an error — which is the quiet one, since
// `_.set(null, …)` then does nothing and the visitor silently stops keeping their settings for
// good. JSON.parse throws on a string it did not write. and a cookie holding a bare number or an
// array is not something a slice spreads out of. past that, a branch of the wrong shape is dropped
// and the rest kept — see `fit` — and the stored letters go through the same checks as the
// cookie's would.
//
// exported because the server reads the same cookie during hydration, and two readers of one
// value that disagreed about what a bad one means is exactly the bug this is. the server has no
// local storage, so it passes no letters
export const decode = (compressed: string, letters?: unknown): TempState | null => {
  try {
    const json = LZString.decompressFromEncodedURIComponent(compressed);
    const state: unknown = json && JSON.parse(json);

    if (!state || typeof state !== 'object' || Array.isArray(state)) {
      return null;
    }

    const read = unpacked(withLetters(upgraded(state as TempState), letters));

    return current(sane(fit(read, WRITTEN) as TempState));
  }
  catch {
    return null;
  }
};

// local storage can be switched off, or full, and then either call throws. what it would have held
// is lost and nothing else is: the levels are in the cookie, and a lesson earns the scores again
const storedLetters = (): unknown => {
  try {
    const json = window.localStorage.getItem(LETTERS);

    return json && JSON.parse(json);
  }
  catch {
    return null;
  }
};

const storeLetters = (letters: Record<string, unknown>) => {
  try {
    if (_.isEmpty(letters)) {
      window.localStorage.removeItem(LETTERS);
    }
    else {
      window.localStorage.setItem(LETTERS, JSON.stringify(letters));
    }
  }
  catch {
    // see `storedLetters`
  }
};

const get = (): TempState => {
  const compressed = Cookies.get(ANONYMOUS_STATE);

  return (compressed && decode(compressed, storedLetters())) || {};
};

// the state split between the two places: every course's letters to local storage, and the rest,
// the course without them, to the cookie. both are written every time, so they cannot drift apart
const set = (state: TempState) => {
  const learn = state.learn as TempState | undefined;
  const progress = (learn?.progress ?? {}) as Record<string, TempState>;

  const cookie = learn?.progress
    ? { ...state, learn: { ...learn, progress: _.mapValues(progress, course => _.omit(course, 'letters')) } }
    : state;

  Cookies.set(
    ANONYMOUS_STATE,
    LZString.compressToEncodedURIComponent(JSON.stringify(cookie)),
    browserAttributes(),
  );

  storeLetters(_.omitBy(_.mapValues(progress, course => course.letters), _.isUndefined));
};

const path = (pathToProp: string, val: unknown) => set(_.set(get(), pathToProp, val));

const assign = (objToExtend: TempState) => set(_.merge(get(), objToExtend));

const clear = () => {
  Cookies.remove(ANONYMOUS_STATE);
  storeLetters({});
};

export default {
  get,
  set,
  path,
  assign,
  clear,
};
