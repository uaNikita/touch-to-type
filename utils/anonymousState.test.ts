// reading the cookie an anonymous visitor carries their settings and their levels in.
//
// it is the one value in the app that arrives from outside and is written by nobody in
// particular: a visitor can edit it, another app on the domain can truncate it, and an old
// version of this app could have written it. both halves read it — the browser before every
// save, the server before every render — so what a bad one means has to be one answer.

import { describe, expect, it } from 'vitest';

import LZString from 'lz-string';
import _ from 'lodash';

import { ANONYMOUS_STATE } from 'constants/cookies';
import { COURSES, MASTERY_SAMPLES } from 'constants/learn';
import anonymousState, { LETTERS, decode } from './anonymousState';

const written = (value: unknown) => (
  LZString.compressToEncodedURIComponent(JSON.stringify(value))
);

type TempCourse = { level?: number; letters?: unknown[] };

// what the browser holds, as written rather than as read back
const cookieState = () => {
  const cookie = document.cookie.split('; ').find(pair => pair.startsWith(`${ANONYMOUS_STATE}=`));

  return JSON.parse(
    LZString.decompressFromEncodedURIComponent(cookie!.slice(ANONYMOUS_STATE.length + 1)),
  );
};

describe('decode', () => {
  it('reads back what the app wrote', () => {
    expect(decode(written({ user: { theme: 'dark' } }))).toEqual({ user: { theme: 'dark' } });
  });

  // LZString answers null for a string it did not compress, and `JSON.parse(null)` is `null`
  // rather than a throw — which is the quiet failure this is really about: `_.set(null, …)`
  // does nothing, so the visitor stops keeping anything and is never told
  it('refuses a cookie it did not write', () => {
    expect(decode('not something LZString produced')).toBeNull();
  });

  it('refuses an empty cookie', () => {
    expect(decode('')).toBeNull();
  });

  // a slice cannot be spread out of either of these, so they must not reach mergeState
  it('refuses json that is not an object', () => {
    expect(decode(written(42)), 'a bare number').toBeNull();
    expect(decode(written('dark')), 'a bare string').toBeNull();
    expect(decode(written(null)), 'null').toBeNull();
    expect(decode(written([1, 2])), 'an array').toBeNull();
  });

  it('refuses a cookie that decompresses to something that is not json', () => {
    expect(decode(LZString.compressToEncodedURIComponent('{ half a'))).toBeNull();
  });

  // the top level being an object is not enough: each of these was merged over defaults as it
  // stood, and the render reading a field of it took every page down
  it('drops a branch of the wrong shape and keeps the rest', () => {
    const letter = {
      character: 'e', typed: 3, mistakes: 0, accuracy: 1, mastery: 3,
    };

    const course = (english: unknown) => written({ learn: { progress: { english } } });

    expect(decode(written({
      user: { theme: 'dark', line: null, keyboard: 'klingon', email: 'a@b.c' },
      learn: { progress: { english: { level: 3, letters: [letter] }, klingon: { level: 2 } } },
      race: { active: 'abc' },
    }))).toEqual({
      user: { theme: 'dark' },
      learn: { progress: { english: { level: 3, letters: [letter] } } },
    });

    expect(decode(written({ user: null, learn: { progress: { russian: { level: '3', letters: ['e'] } } } })))
      .toEqual({ learn: { progress: { russian: {} } } });

    expect(decode(written({ learn: { progress: { english: null } } })))
      .toEqual({ learn: { progress: {} } });

    // the reach came later, so a letter without it is an old cookie rather than a bad one — but
    // a reach that is not a number would score every letter NaN
    expect(decode(course({ letters: [{ ...letter, timed: 1, ms: 'slow' }] })))
      .toEqual({ learn: { progress: { english: {} } } });

    // and so would half of the pair, or a time below zero
    expect(decode(course({ letters: [{ ...letter, timed: 1 }] })))
      .toEqual({ learn: { progress: { english: {} } } });

    expect(decode(course({ letters: [{ ...letter, timed: 1, ms: -100 }] })))
      .toEqual({ learn: { progress: { english: {} } } });
  });

  // the cookie keeps a score as it was worked out, and the rules can change under it: 40
  // clean touches were a full score when 20 were enough
  it('works a saved score out again under the rules in force', () => {
    const letter = {
      character: 'о', typed: 40, mistakes: 0, accuracy: 1, mastery: 100,
    };

    const rescored = { ...letter, mastery: Math.round(100 * 40 / MASTERY_SAMPLES) };

    expect(decode(written({ learn: { progress: { russian: { level: 4, letters: [letter] } } } })))
      .toEqual({ learn: { progress: { russian: { level: 4, letters: [rescored] } } } });
  });

  // a cookie from before there was a course per language held the one course there was, and that
  // was english's. a bad old one is dropped the way a bad new one is
  it('reads a cookie written before there was a course per language as english’s', () => {
    const letter = {
      character: 'h', typed: 40, mistakes: 0, accuracy: 1, mastery: 100,
    };

    const rescored = { ...letter, mastery: Math.round(100 * 40 / MASTERY_SAMPLES) };

    expect(decode(written({ learn: { level: 4, letters: [letter] } })))
      .toEqual({ learn: { progress: { english: { level: 4, letters: [rescored] } } } });

    expect(decode(written({ user: null, learn: { level: '3', letters: ['e'] } })))
      .toEqual({ learn: { progress: { english: {} } } });
  });

  // the cookie rides on every request and has 4 kB, and the scores grow with every course while
  // the render can do without them — so they are local storage's, and `get` puts them back
  it('keeps the letters in local storage and the rest in the cookie', () => {
    const letter = {
      character: 'e', typed: 120, mistakes: 6, accuracy: 0.95, timed: 90, ms: 400, mastery: 95,
    };
    const state = {
      user: { theme: 'dark' },
      learn: { progress: { english: { level: 3, letters: [letter] } }, tip: 4 },
    };

    anonymousState.set(state);

    expect(cookieState()).toStrictEqual({
      user: { theme: 'dark' }, learn: { progress: { english: { level: 3 } }, tip: 4 },
    });
    expect(JSON.parse(window.localStorage.getItem(LETTERS)!)).toStrictEqual({ english: [letter] });
    expect(anonymousState.get()).toStrictEqual(state);

    anonymousState.clear();

    expect(window.localStorage.getItem(LETTERS), 'and clearing takes both').toBeNull();
  });

  it('gives a course a few bytes of the cookie, however many letters it has', () => {
    const progress = Object.fromEntries((['english', 'russian', 'german'] as const).map(language => [
      language,
      {
        level: 20,
        letters: COURSES[language].order.map((character, i) => ({
          character, typed: 1000 + i, mistakes: i, accuracy: 0.97, timed: 900 + i, ms: 300 + i,
        })),
      },
    ]));

    anonymousState.set({ learn: { progress } });

    const cookie = document.cookie.split('; ').find(pair => pair.startsWith(`${ANONYMOUS_STATE}=`));

    expect(cookie!.length).toBeLessThan(200);
    expect(_.get(anonymousState.get(), 'learn.progress.german.letters'))
      .toHaveLength(COURSES.german.order.length);

    anonymousState.clear();
  });

  // only a version from before the split put letters in the cookie, and a tab still running it
  // wrote them after anything in storage. a course the cookie does not hold has no level for them
  it('takes the letters a cookie still carries first, and none for a course it does not hold', () => {
    const older = { character: 'e', typed: 120, mistakes: 6, accuracy: 0.95, timed: 90, ms: 400 };
    const newer = { ...older, typed: 60 };
    const cookie = { learn: { progress: { english: { level: 3, letters: [older] } } } };

    document.cookie = `${ANONYMOUS_STATE}=${written(cookie)}`;
    window.localStorage.setItem(LETTERS, JSON.stringify({ english: [newer], russian: [newer] }));

    const progress = _.get(anonymousState.get(), 'learn.progress') as Record<string, TempCourse>;

    expect(progress.english.letters).toMatchObject([older]);
    expect(progress).not.toHaveProperty('russian');

    anonymousState.clear();
  });

  // local storage is the visitor's to edit as much as the cookie is, and read by the same checks
  it('drops stored letters of the wrong shape, as it would the cookie’s', () => {
    document.cookie = `${ANONYMOUS_STATE}=${written({ learn: { progress: { english: { level: 3 } } } })}`;
    window.localStorage.setItem(LETTERS, JSON.stringify({ english: [{ character: 'e', typed: 'x' }] }));

    expect(anonymousState.get()).toStrictEqual({ learn: { progress: { english: { level: 3 } } } });

    window.localStorage.setItem(LETTERS, '{ half a');

    expect(anonymousState.get(), 'or not json at all')
      .toStrictEqual({ learn: { progress: { english: { level: 3 } } } });

    anonymousState.clear();
  });

  // a letter saved before the reach was timed has no pair, and a row has room for one regardless
  it('reads a row with no reach as a letter not timed yet', () => {
    const row = ['e', 40, 0, 1, null, null];

    const letter = {
      character: 'e', typed: 40, mistakes: 0, accuracy: 1, mastery: Math.round(100 * 40 / MASTERY_SAMPLES),
    };

    expect(decode(written({ learn: { progress: { english: { level: 1, letters: [row] } } } })))
      .toEqual({ learn: { progress: { english: { level: 1, letters: [letter] } } } });
  });
});
