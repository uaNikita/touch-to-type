// what a run of typing is reported as, which two modes read out and which therefore has to mean
// the same thing in both. the arithmetic is small; what is pinned here is the editorial position
// inside it — that a fast run full of typos is worth less than a careful slow one.
//
// and the accuracy inside it separately, because the race reaches it by a second road: a lane
// knows the characters it got through and the typos that were reported, where a run counts the
// keystrokes. the two must not be able to arrive at different numbers.

import { describe, expect, it } from 'vitest';

import { accuracyOf, metricsOf } from './metrics';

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

  it('leaves a typo out of the speed but not out of the accuracy', () => {
    // 200 keystrokes in the minute, 20 of them wrong: 180 landed, so 36 words rather than 40
    const run = metricsOf({ typed: 200, mistakes: 20, ms: MINUTE });

    expect(run.wpm).toBe(36);
    expect(run.accuracy).toBe(90);
  });

  it('charges 90% accuracy about a quarter of the score', () => {
    const clean = metricsOf({ typed: 200, mistakes: 0, ms: MINUTE });
    const sloppy = metricsOf({ typed: 200, mistakes: 20, ms: MINUTE });

    // accuracy reaches the score three times over — through the words, through the speed and
    // once explicitly — so the same keystrokes at 90% are worth 0.9³ of them at 100%. this is
    // the number `scoreOf` used to get from an explicit cube, and the point of pinning it is
    // that the two spellings are not obviously the same one
    expect(sloppy.score / clean.score).toBeCloseTo(0.729, 3);
  });

  it('charges the score for inaccuracy far harder than for slowness', () => {
    const fast = metricsOf({ typed: 200, mistakes: 20, ms: MINUTE });
    const careful = metricsOf({ typed: 200, mistakes: 0, ms: MINUTE * 1.25 });

    expect(fast.wpm, 'ahead on the clock').toBeGreaterThan(careful.wpm);
    expect(fast.accuracy).toBe(90);

    // same characters, and the careful run is slower — but it scores higher, which is the
    // editorial position of the number
    expect(careful.score).toBeGreaterThan(fast.score);
  });

  // the race reads this one directly: a lane knows the characters it got through and the
  // typos it reported, and neither of those is the gross keystroke count a run is measured by
  it('reads accuracy off the characters that landed and the ones that did not', () => {
    expect(accuracyOf(180, 20)).toBe(90);
    expect(accuracyOf(200, 0)).toBe(100);

    // and the same two figures a run would hand it, so the two modes cannot drift apart
    expect(accuracyOf(180, 20)).toBe(metricsOf({ typed: 200, mistakes: 20, ms: 60_000 }).accuracy);

    // nothing typed and nothing wrong: nothing to charge against
    expect(accuracyOf(0, 0)).toBe(100);
  });

  it('reports a run nobody typed as nothing rather than as infinitely fast', () => {
    expect(metricsOf({ typed: 0, mistakes: 0, ms: 0 })).toStrictEqual({
      typed: 0,
      landed: 0,
      words: 0,
      seconds: 0,
      wpm: 0,
      accuracy: 100,
      score: 0,
    });
  });
});
