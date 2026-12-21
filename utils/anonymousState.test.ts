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
import anonymousState, { decode } from './anonymousState';

const written = (value: unknown) => (
  LZString.compressToEncodedURIComponent(JSON.stringify(value))
);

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

  // a tab opened before the rows runs the version that cannot read them, and it writes the cookie
  // back without every letter it could not — so objects, score and all, for as long as they fit
  it('writes the letters as the version before the rows can read them', () => {
    const letter = {
      character: 'e', typed: 120, mistakes: 6, accuracy: 0.95, timed: 90, ms: 400, mastery: 95,
    };

    anonymousState.set({ learn: { progress: { english: { level: 3, letters: [letter] } } } });

    expect(cookieState().learn.progress.english.letters).toStrictEqual([letter]);

    anonymousState.clear();
  });

  // the field names, written out for every letter of every course, were most of a cookie that no
  // longer fitted three courses. the score is not written at all, since a read works it out again
  it('writes each letter as a row without its score once the objects would not be kept', () => {
    // three courses of letters with figures as varied as a visitor's, so that the objects compress
    // no better than theirs would: ~4.2 kB, where the rows are ~2.5
    let seed = 7;
    const next = (n: number) => {
      seed = (seed * 48271) % 2147483647;

      return seed % n;
    };
    const letter = (character: string) => ({
      character,
      typed: 10000 + next(90000),
      mistakes: next(900),
      accuracy: 0.9 + next(1000) / 10000,
      timed: 1000 + next(9000),
      ms: 100 + next(900),
      mastery: next(100),
    });

    const courses = Object.fromEntries((['english', 'russian', 'german'] as const).map(language => (
      [language, { level: 30, letters: COURSES[language].order.map(letter) }]
    )));
    const stored = _.omit(courses.german.letters[0], 'mastery');

    anonymousState.set({ learn: { progress: courses } });

    expect(cookieState().learn.progress.german.letters[0]).toStrictEqual(Object.values(stored));
    // the score is worked out again rather than read back
    expect(_.get(anonymousState.get(), 'learn.progress.german.letters[0]')).toMatchObject(stored);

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
