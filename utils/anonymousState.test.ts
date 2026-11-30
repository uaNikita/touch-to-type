// reading the cookie an anonymous visitor carries their settings and their level in.
//
// it is the one value in the app that arrives from outside and is written by nobody in
// particular: a visitor can edit it, another app on the domain can truncate it, and an old
// version of this app could have written it. both halves read it — the browser before every
// save, the server before every render — so what a bad one means has to be one answer.

import { describe, expect, it } from 'vitest';

import LZString from 'lz-string';

import { decode } from './anonymousState';

const written = (value: unknown) => (
  LZString.compressToEncodedURIComponent(JSON.stringify(value))
);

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
      character: 'e', typed: 3, mistakes: 0, accuracy: 1, mastery: 0.5,
    };

    expect(decode(written({
      user: { theme: 'dark', line: null, keyboard: 'klingon', email: 'a@b.c' },
      learn: { level: 3, letters: [letter] },
      race: { active: 'abc' },
    }))).toEqual({
      user: { theme: 'dark' },
      learn: { level: 3, letters: [letter] },
    });

    expect(decode(written({ user: null, learn: { level: '3', letters: ['e'] } })))
      .toEqual({ learn: {} });
  });
});
