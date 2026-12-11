// the progression rules, which the browser and the server both run — and the reason this
// module is pure is so that "they agree" is something a test can hold them to rather than
// something two implementations promise each other.
//
// what is pinned here is the behaviour the mode is designed around: a score that eases in
// rather than being earned in two keystrokes, one that follows recent lessons rather than the
// whole history, and a level that goes up when every letter is over the line and never comes
// back down.

import _ from 'lodash';
import { describe, expect, it } from 'vitest';

import {
  ALPHABET,
  ALPHABET_LEVEL,
  CAPITALS,
  INITIAL_LETTERS,
  LESSON_EVIDENCE,
  LETTER_ORDER,
  MASTERY_SAMPLES,
  MASTERY_THRESHOLD,
  MAX_LEVEL,
  REACH_CEILING_MS,
  REACH_TARGET_MS,
  applyLesson,
  isKnown,
  lettersForLevel,
  levelProgress,
  masteryOf,
  nextLetter,
  rescore,
  takesShift,
  unitsOf,
} from './learn';
import type { LearnProgress, LetterMastery, LetterTally } from './learn';
import { keyboards } from './languages';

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

  it('runs out at the end of the curriculum rather than past it', () => {
    expect(lettersForLevel(MAX_LEVEL)).toStrictEqual(LETTER_ORDER);
    expect(lettersForLevel(MAX_LEVEL + 5)).toStrictEqual(LETTER_ORDER);
    expect(nextLetter(MAX_LEVEL)).toBeNull();
  });

  it('finishes the alphabet first, then opens capitals, then the marks', () => {
    expect(lettersForLevel(ALPHABET_LEVEL)).toStrictEqual(ALPHABET);
    expect(nextLetter(ALPHABET_LEVEL)).toBe(CAPITALS);
    expect(LETTER_ORDER.slice(ALPHABET.length)).toStrictEqual([CAPITALS, '.', ',', '\'', '-', '?']);
  });

  // the server checks a tally entry is one code point, so a unit has to be one
  it('names every unit with a single character', () => {
    expect(LETTER_ORDER.filter(unit => [...unit].length !== 1)).toStrictEqual([]);
  });

  it('reads a capital as its letter and Shift, and anything else as itself', () => {
    expect(unitsOf('E')).toStrictEqual(['e', CAPITALS]);
    expect(unitsOf('e')).toStrictEqual(['e']);
    expect(unitsOf('.')).toStrictEqual(['.']);
    expect(unitsOf('?')).toStrictEqual(['?']);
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
    const bad = applyLesson(start, [
      { character: 'e', typed: MASTERY_SAMPLES, mistakes: MASTERY_SAMPLES / 2 },
    ]);

    expect(masteryOf(bad.letters, 'e')).toBe(50);

    const recovering = drill(bad, clean(['e']), 1);

    expect(masteryOf(recovering.letters, 'e'), 'one good lesson is visible immediately')
      .toBeGreaterThan(masteryOf(bad.letters, 'e'));

    const recovered = drill(bad, clean(['e']), 6);

    expect(masteryOf(recovered.letters, 'e'), 'and a few of them undo it')
      .toBeGreaterThanOrEqual(MASTERY_THRESHOLD);
  });

  it('moves a score by as much as the lesson says about the letter', () => {
    const solid = applyLesson(start, clean(['e']));

    const once = applyLesson(solid, [{ character: 'e', typed: 1, mistakes: 1 }]);

    expect(masteryOf(once.letters, 'e'), 'one slip is one keystroke of evidence')
      .toBeGreaterThanOrEqual(MASTERY_THRESHOLD);

    const often = applyLesson(solid, [
      { character: 'e', typed: LESSON_EVIDENCE, mistakes: LESSON_EVIDENCE },
    ]);

    expect(masteryOf(often.letters, 'e'), 'a lesson of slips is a lesson of them')
      .toBeLessThan(MASTERY_THRESHOLD);
  });

  it('keeps the totals whatever the score does', () => {
    const first = applyLesson(start, [{ character: 'e', typed: 10, mistakes: 3 }]);
    const second = applyLesson(first, [{ character: 'e', typed: 4, mistakes: 0 }]);

    expect(second.letters[0]).toMatchObject({ character: 'e', typed: 14, mistakes: 3 });
  });

  // a score is stored, and only worked out again when a lesson carries the letter — so one
  // saved under older rules has to be re-derived as it is read, or it stands until then
  it('works a saved score out again under the rules in force', () => {
    const saved = {
      character: 'h', typed: 40, mistakes: 0, accuracy: 1, timed: 0, ms: 0, mastery: 100,
    };

    expect(rescore([saved]))
      .toEqual([{ ...saved, mastery: Math.round(100 * 40 / MASTERY_SAMPLES) }]);
  });
});

// a lesson's worth of `character`, every touch clean and timed at `ms`
const timedAt = (character: string, ms: number, typed = LESSON_EVIDENCE * 2): LetterTally[] => [{
  character, typed, mistakes: 0, timed: typed, totalMs: typed * ms,
}];

// what the keypad stops lighting straight away
describe('a known key', () => {
  const passed = (character: string, mastery = MASTERY_THRESHOLD): LetterMastery => ({
    character, typed: MASTERY_SAMPLES, mistakes: 0, accuracy: 1, timed: 0, ms: 0, mastery,
  });

  it('is one whose every unit has passed the threshold', () => {
    const letters = [passed('e'), passed('t', MASTERY_THRESHOLD - 1)];

    expect(isKnown(letters, 'e')).toBe(true);
    expect(isKnown(letters, 't')).toBe(false);
    expect(isKnown(letters, 'E'), 'a capital needs Shift as well').toBe(false);
    expect(isKnown([...letters, passed(CAPITALS)], 'E')).toBe(true);
  });

  it('includes the space, which nobody has to be shown, and nothing the course does not teach', () => {
    expect(isKnown([], ' ')).toBe(true);
    expect(isKnown([passed('e')], '7')).toBe(false);
  });
});

// which keystrokes are never timed, and which way a held Shift is read when the key has no case
describe('taking Shift', () => {
  const keys = _.find(keyboards, { name: 'english' })!.keys;

  it('is what a capital and a mark over another key need, and nothing a key types alone', () => {
    expect(['A', '?', '!'].map(character => takesShift(keys, character))).toStrictEqual([
      true, true, true,
    ]);

    expect(['a', '.', '\'', ' ', CAPITALS].map(character => takesShift(keys, character)))
      .toStrictEqual([false, false, false, false, false]);
  });
});

describe('the reach', () => {
  // accuracy alone let through a visitor who looks for every key, which is the reason the time
  // is in the score at all
  it('holds a letter typed clean but slowly under the line', () => {
    const slow = drill(start, timedAt('e', 2 * REACH_TARGET_MS), 10);

    expect(slow.letters[0].accuracy, 'not one miss').toBe(1);
    expect(masteryOf(slow.letters, 'e')).toBeLessThan(MASTERY_THRESHOLD);

    const sure = drill(start, timedAt('e', REACH_TARGET_MS - 100), 10);

    expect(masteryOf(sure.letters, 'e'), 'under the target the time costs nothing').toBe(100);
  });

  it('eases a first timing in rather than letting it decide', () => {
    const solid = applyLesson(start, clean(['e']));

    // the slowest a reach can count for, which is what a pause mid-word now comes to
    const once = applyLesson(solid, timedAt('e', REACH_CEILING_MS, 1));

    expect(masteryOf(once.letters, 'e'), 'one slow reach is one reach of evidence')
      .toBeGreaterThanOrEqual(MASTERY_THRESHOLD);
  });

  it('leaves the reach alone when a lesson times nothing', () => {
    const timed = applyLesson(start, timedAt('e', 2 * REACH_TARGET_MS));
    const drilled = applyLesson(timed, clean(['e'], 20));

    expect(drilled.letters[0]).toMatchObject(_.pick(timed.letters[0], ['timed', 'ms']));
  });

  // a letter saved before the reach was measured, in the database or in an old cookie
  it('keeps a score saved before speed counted until its letter comes round', () => {
    const saved = {
      character: 'h', typed: MASTERY_SAMPLES, mistakes: 0, accuracy: 1, mastery: 100,
    } as LetterMastery;

    expect(rescore([saved])[0].mastery).toBe(100);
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
