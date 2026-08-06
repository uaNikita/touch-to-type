// the progression rules, which the browser and the server both run — and the reason this
// module is pure is so that "they agree" is something a test can hold them to rather than
// something two implementations promise each other.
//
// what is pinned here is the behaviour the mode is designed around: a score that eases in
// rather than being earned in two keystrokes, one that follows recent lessons rather than the
// whole history, and a level that goes up when every letter is over the line and never comes
// back down.

import { describe, expect, it } from 'vitest';

import {
  INITIAL_LETTERS,
  LETTER_ORDER,
  MASTERY_SAMPLES,
  MASTERY_THRESHOLD,
  MAX_LEVEL,
  applyLesson,
  lettersForLevel,
  levelProgress,
  masteryOf,
  metricsOf,
  nextLetter,
} from './learn';
import type { LearnProgress, LetterTally } from './learn';

const start: LearnProgress = { level: 1, letters: [] };

const clean = (characters: string[], typed = MASTERY_SAMPLES): LetterTally[] => (
  characters.map(character => ({ character, typed, mistakes: 0 }))
);

const drill = (
  progress: LearnProgress,
  tallies: LetterTally[],
  times: number,
): LearnProgress => (
  Array.from({ length: times }).reduce<LearnProgress>(
    current => applyLesson(current, tallies),
    progress,
  )
);

describe('the curriculum', () => {
  it('starts with a handful of letters and adds one per level', () => {
    expect(lettersForLevel(1)).toStrictEqual(LETTER_ORDER.slice(0, INITIAL_LETTERS));
    expect(lettersForLevel(2)).toStrictEqual(LETTER_ORDER.slice(0, INITIAL_LETTERS + 1));
    expect(lettersForLevel(2)).toContain(nextLetter(1));
  });

  it('runs out at the end of the alphabet rather than past it', () => {
    expect(lettersForLevel(MAX_LEVEL)).toStrictEqual(LETTER_ORDER);
    expect(lettersForLevel(MAX_LEVEL + 5)).toStrictEqual(LETTER_ORDER);
    expect(nextLetter(MAX_LEVEL)).toBeNull();
  });
});

describe('mastery', () => {
  it('eases in rather than being earned in two keystrokes', () => {
    const early = applyLesson(start, clean(['e'], 2));

    expect(early.letters[0].accuracy, 'typed perfectly').toBe(1);
    expect(masteryOf(early.letters, 'e'), 'but hardly typed').toBeLessThan(MASTERY_THRESHOLD);

    const enough = applyLesson(start, clean(['e']));

    expect(masteryOf(enough.letters, 'e')).toBe(100);
  });

  it('follows recent lessons, so an old mistake fades', () => {
    const bad = applyLesson(start, [{ character: 'e', typed: MASTERY_SAMPLES, mistakes: 10 }]);

    expect(masteryOf(bad.letters, 'e')).toBe(50);

    const recovering = drill(bad, clean(['e']), 1);

    expect(masteryOf(recovering.letters, 'e'), 'one good lesson is visible immediately')
      .toBeGreaterThan(masteryOf(bad.letters, 'e'));

    const recovered = drill(bad, clean(['e']), 6);

    expect(masteryOf(recovered.letters, 'e'), 'and a few of them undo it')
      .toBeGreaterThanOrEqual(MASTERY_THRESHOLD);
  });

  it('keeps the totals whatever the score does', () => {
    const first = applyLesson(start, [{ character: 'e', typed: 10, mistakes: 3 }]);
    const second = applyLesson(first, [{ character: 'e', typed: 4, mistakes: 0 }]);

    expect(second.letters[0]).toMatchObject({ character: 'e', typed: 14, mistakes: 3 });
  });
});

describe('lesson metrics', () => {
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

describe('progression', () => {
  it('unlocks the next letter only when every letter of the level is over the line', () => {
    const [first, ...rest] = lettersForLevel(1);

    const partial = applyLesson(start, clean(rest));

    expect(partial.level, 'one letter is still untouched').toBe(1);

    const complete = applyLesson(partial, clean([first]));

    expect(complete.level).toBe(2);
    expect(lettersForLevel(complete.level)).toContain(nextLetter(1));
  });

  it('never takes a level back when a letter slips', () => {
    const complete = applyLesson(start, clean(lettersForLevel(1)));

    const slipped = drill(
      complete,
      [{ character: lettersForLevel(1)[0], typed: 10, mistakes: 10 }],
      5,
    );

    expect(masteryOf(slipped.letters, lettersForLevel(1)[0])).toBeLessThan(MASTERY_THRESHOLD);
    expect(slipped.level, 'the letter it unlocked stays unlocked').toBe(complete.level);
  });

  it('stops at the last level', () => {
    const everything = drill({ level: MAX_LEVEL, letters: [] }, clean(LETTER_ORDER), 2);

    expect(everything.level).toBe(MAX_LEVEL);
  });

  it('reports how far through the level the visitor is', () => {
    expect(levelProgress(start), 'nothing typed').toBe(0);

    const complete = applyLesson(start, clean(lettersForLevel(1)));

    // the level moved on, so the bar is measuring the new one — which the new letter has
    // contributed nothing to yet
    expect(levelProgress(complete)).toBeLessThan(100);
    expect(levelProgress({ ...complete, level: 1 }), 'the level it just finished').toBe(100);
  });

  it('does not let one mastered letter paper over a weak one', () => {
    const [weak, ...rest] = lettersForLevel(1);

    const lopsided = applyLesson(
      applyLesson(start, clean(rest)),
      [{ character: weak, typed: MASTERY_SAMPLES, mistakes: MASTERY_SAMPLES }],
    );

    expect(masteryOf(lopsided.letters, weak)).toBe(0);
    expect(levelProgress(lopsided)).toBe(Math.round((100 * rest.length) / (rest.length + 1)));
  });
});
