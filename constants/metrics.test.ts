// what a run of typing is reported as, which two modes read out and which therefore has to mean
// the same thing in both. the arithmetic is small; what is pinned here is the editorial position
// inside it — that a fast run full of typos is worth less than a careful slow one.
//
// and the accuracy inside it separately, because the race reaches it by a second road: a lane
// knows the characters it got through and the typos that were reported, where a run counts the
// keystrokes. the two must not be able to arrive at different numbers.

import { describe, expect, it } from 'vitest';

import {
  HISTORY_RUNS, accuracyOf, metricsOf, trendOf, withRun,
} from './metrics';

describe('run metrics', () => {
  const MINUTE = 60_000;

  it('measures speed in five-character words', () => {
    // 201 keys in a minute: the first started the clock, and the other 200 are 40 words
    expect(metricsOf({ typed: 201, mistakes: 0, ms: MINUTE }).wpm).toBe(40);
    expect(metricsOf({ typed: 101, mistakes: 0, ms: MINUTE / 2 }).wpm).toBe(40);
  });

  it('does not count the key that started the clock', () => {
    // 100 keys are 99 gaps, so a minute of them is 19.8 words rather than 20
    expect(metricsOf({ typed: 100, mistakes: 0, ms: MINUTE }).wpm).toBeCloseTo(19.8, 10);
    expect(metricsOf({ typed: 1, mistakes: 0, ms: MINUTE }).wpm).toBe(0);
  });

  it('counts every keystroke against accuracy', () => {
    expect(metricsOf({ typed: 200, mistakes: 0, ms: MINUTE }).accuracy).toBe(100);
    expect(metricsOf({ typed: 200, mistakes: 10, ms: MINUTE }).accuracy).toBe(95);
  });

  it('leaves a typo out of the speed but not out of the accuracy', () => {
    // 200 keystrokes in the minute, 20 of them wrong: 180 landed, the first of which started
    // the clock, so 35.8 words rather than 39.8
    const run = metricsOf({ typed: 200, mistakes: 20, ms: MINUTE });

    expect(run.wpm).toBeCloseTo(35.8, 10);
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

// the arrow beside a figure: the latest runs against as many before them, never one against one
describe('trend', () => {
  const MINUTE = 60_000;
  const run = (typed: number, mistakes: number, ms = MINUTE) => metricsOf({ typed, mistakes, ms });
  const times = (count: number, typed: number) => (
    Array.from({ length: count }, () => run(typed, 0))
  );

  it('draws nothing until there are three runs a side', () => {
    expect(trendOf([])).toBeNull();
    expect(trendOf(times(5, 101))).toBeNull();
    expect(trendOf(times(6, 101))?.runs).toBe(3);
  });

  it('compares the latest runs with as many before them, up to ten a side', () => {
    // three runs at 20 words a minute, then three at 40
    expect(trendOf([...times(3, 101), ...times(3, 201)])?.wpm).toBeCloseTo(20, 10);

    // past twenty runs the oldest drop out: the five slow ones here are not read at all
    expect(trendOf([...times(5, 101), ...times(20, 201)]))
      .toMatchObject({ runs: 10, wpm: 0, accuracy: 0 });
  });

  it('pools a stretch rather than averaging its runs', () => {
    // 300 timed keys over a minute and a half: 40 words a minute
    const before = [run(101, 0, MINUTE / 2), run(101, 0, MINUTE / 2), run(101, 0, MINUTE / 2)];
    // a short run at 40 and two long ones at 20. run by run that averages 26.7; pooled it is
    // 450 timed keys over 4.25 minutes, 21.2 — the long runs are most of the typing
    const latest = [run(51, 0, MINUTE / 4), run(201, 0, MINUTE * 2), run(201, 0, MINUTE * 2)];

    expect(trendOf([...before, ...latest])?.wpm).toBeCloseTo(450 / 5 / 4.25 - 40, 10);
  });

  it('keeps no more history than the widest trend reads', () => {
    const history = Array.from({ length: HISTORY_RUNS }, (_, index) => run(101 + index, 0));
    const next = withRun(history, run(500, 0));

    expect(next).toHaveLength(HISTORY_RUNS);
    expect(next[0], 'the oldest falls off').toBe(history[1]);
    expect(next.at(-1)!.typed, 'the newest is last').toBe(500);
  });

  it('reads accuracy over every key of the stretch', () => {
    // one run with 50 typos out of 150 keys and two clean ones: 250 of 300 keys right
    const sloppy = [run(150, 50), run(100, 0), run(50, 0)];

    expect(trendOf([...times(3, 100), ...sloppy])?.accuracy)
      .toBeCloseTo((250 / 300) * 100 - 100, 10);
  });
});
