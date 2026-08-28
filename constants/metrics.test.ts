// what a run of typing is reported as, which two modes now read out and which therefore has to
// mean the same thing in both. the arithmetic is small; what is pinned here is the editorial
// position inside it — that a fast run full of typos is worth less than a careful slow one.

import { describe, expect, it } from 'vitest';

import { metricsOf } from './metrics';

describe('run metrics', () => {
  const MINUTE = 60_000;

  it('measures speed in five-character words', () => {
    // 200 characters in a minute is 40 words
    expect(metricsOf({ typed: 200, mistakes: 0, ms: MINUTE }).wpm).toBe(40);
    expect(metricsOf({ typed: 100, mistakes: 0, ms: MINUTE / 2 }).wpm).toBe(40);
  });

  it('counts every keystroke against accuracy', () => {
    expect(metricsOf({ typed: 200, mistakes: 0, ms: MINUTE }).accuracy).toBe(100);
    expect(metricsOf({ typed: 200, mistakes: 10, ms: MINUTE }).accuracy).toBe(95);
  });

  it('charges the score for inaccuracy far harder than for slowness', () => {
    const fast = metricsOf({ typed: 200, mistakes: 20, ms: MINUTE });
    const careful = metricsOf({ typed: 200, mistakes: 0, ms: MINUTE * 1.25 });

    expect(fast.wpm, 'a quarter faster').toBeGreaterThan(careful.wpm);
    expect(fast.accuracy).toBe(90);

    // same characters, and the careful run is slower — but it scores higher, which is the
    // editorial position of the number
    expect(careful.score).toBeGreaterThan(fast.score);
  });

  it('reports a run nobody typed as nothing rather than as infinitely fast', () => {
    expect(metricsOf({ typed: 0, mistakes: 0, ms: 0 })).toStrictEqual({
      wpm: 0,
      accuracy: 100,
      score: 0,
    });
  });
});
