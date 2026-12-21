// an anonymous visitor's state, and now the whole of it — small enough to ride on every
// request, which is what lets the server hydrate the store from it before the first byte.
// tempLocalStorage held whatever was too big for that, and what it held was the statistic;
// the page that drew it is behind an account now, so nothing is left on the other side
//
// compressed rather than plain, because it does not otherwise fit: uri-encoding json inflates it
// far past the 4 kB a browser stores. and a letter is read as a row as well as an object (see
// `packed`): with three learn courses finished the objects came to ~4.3 kB compressed, and the
// rows to ~2.7. five courses are ~3.9 kB, so a sixth language needs another way to keep them —
// a cookie per course, say. for now the rows are written only where the objects would not fit —
// see `encoded` for why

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

// what the app writes into the cookie, and so all a cookie is allowed to bring back: the
// settings, and the learn progress in every course
const WRITTEN = {
  user: _.pick(defaults.user, [
    'keyboard', 'theme', 'lightPalette', 'darkPalette', 'metronome', 'line', 'keypad',
  ]),
  learn: _.pick(defaults.learn, ['progress']),
};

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

// a letter's fields in the order its row lists them. `mastery` is not among them: `rescore` works
// it out again on every read anyway, so writing it down only cost room
const LETTER_FIELDS = ['character', 'typed', 'mistakes', 'accuracy', 'timed', 'ms'] as const;

// the letters as rows, which is what the cookie is written in where the objects do not fit (see
// `encoded`) — the field names, repeated for every letter of every course, were most of the size
const packed = (state: TempState): TempState => {
  const learn = state.learn as TempState | undefined;

  if (!_.isPlainObject(learn?.progress)) {
    return state;
  }

  const progress = _.mapValues(learn!.progress as Record<string, TempState>, course => ({
    ...course,
    letters: (course.letters as LetterMastery[] | undefined)?.map(
      letter => LETTER_FIELDS.map(field => letter[field]),
    ),
  }));

  return { ...state, learn: { ...learn, progress } };
};

// rows back into letters, before anything checks them. a cookie written before the rows holds
// objects, which pass through as they are. a letter saved before the reach was timed has no pair,
// which a row writes as nulls, and those are dropped so that it reads as it did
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

// what the cookie decompresses to, or null for anything that is not a json object. **a cookie
// this module did not write is a visitor's own to send**, so nothing that reads one may throw:
// it arrives on every request and with every save, and three things can go wrong. LZString
// answers null for a string it did not compress, and `JSON.parse(null)` is `null` rather than
// an error — which is the quiet one, since `_.set(null, …)` then does nothing and the visitor
// silently stops keeping their settings for good. JSON.parse throws on a string it did not
// write. and a cookie holding a bare number or an array is not something a slice spreads out of.
// past that, a branch of the wrong shape is dropped and the rest kept — see `fit`.
//
// exported because the server reads the same cookie during hydration, and two readers of one
// value that disagreed about what a bad one means is exactly the bug this is
export const decode = (compressed: string): TempState | null => {
  try {
    const json = LZString.decompressFromEncodedURIComponent(compressed);
    const state: unknown = json && JSON.parse(json);

    return state && typeof state === 'object' && !Array.isArray(state)
      ? current(sane(fit(unpacked(upgraded(state as TempState)), WRITTEN) as TempState))
      : null;
  }
  catch {
    return null;
  }
};

const get = (): TempState => {
  const compressed = Cookies.get(ANONYMOUS_STATE);

  return (compressed && decode(compressed)) || {};
};

// what a browser keeps of a cookie's name and value together. a longer one is dropped, silently
const COOKIE_BYTES = 4096;

// the letters are still written as objects, as the version before the rows wrote them, because a
// tab opened before the deploy runs that version: it reads a row as a broken letter, drops it, and
// writes the cookie back without any. rows only where the objects would not be kept anyway. once
// this has been live long enough that no such tab is left, write `packed` alone
const encoded = (state: TempState) => {
  const objects = LZString.compressToEncodedURIComponent(JSON.stringify(state));

  return ANONYMOUS_STATE.length + 1 + objects.length <= COOKIE_BYTES
    ? objects
    : LZString.compressToEncodedURIComponent(JSON.stringify(packed(state)));
};

const set = (state: TempState) => {
  Cookies.set(ANONYMOUS_STATE, encoded(state), browserAttributes());
};

const path = (pathToProp: string, val: unknown) => set(_.set(get(), pathToProp, val));

const assign = (objToExtend: TempState) => set(_.merge(get(), objToExtend));

const clear = () => Cookies.remove(ANONYMOUS_STATE);

export default {
  get,
  set,
  path,
  assign,
  clear,
};
