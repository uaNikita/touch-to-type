// the progression rules, which the browser and the server both run — and the reason this
// module is pure is so that "they agree" is something a test can hold them to rather than
// something two implementations promise each other.
//
// what is pinned here is the behaviour the mode is designed around: a score that eases in
// rather than being earned in two keystrokes, one that follows recent lessons rather than the
// whole history, and a level that goes up while no more than one letter is under the line and
// never comes back down.

import * as _ from 'lodash-es';
import { describe, expect, it } from 'vitest';

import {
  CAPITALS,
  COURSES,
  EXAM_ACCURACY,
  EXAM_REACH_MS,
  INITIAL_LETTERS,
  LESSON_EVIDENCE,
  MASTERY_SAMPLES,
  MASTERY_THRESHOLD,
  REACH_CEILING_MS,
  REACH_TARGET_MS,
  WEAK_ALLOWED,
  applyLesson,
  capitalOf,
  examResult,
  isExamDue,
  isKnown,
  keptCourse,
  lettersForLevel,
  masteryOf,
  nextLetter,
  rescore,
  rescoreProgress,
  takesShift,
  unitsOf,
} from './learn';
import type { LearnProgress, LetterMastery, LetterTally } from './learn';
import { keyboards } from './languages';
import { LANGUAGE_NAMES } from './languages/types';

const start: LearnProgress = { level: 1, letters: [] };

// the rules are the same in every course, so all but the curriculum's own tests run on english's
const english = COURSES.english;
const apply = (progress: LearnProgress, tallies: LetterTally[]) => (
  applyLesson(progress, tallies, 'english')
);
const unlockedAt = (level: number) => lettersForLevel(level, 'english');

const clean = (characters: string[], typed = MASTERY_SAMPLES): LetterTally[] => (
  characters.map(character => ({ character, typed, mistakes: 0 }))
);

const drill = (
  progress: LearnProgress,
  tallies: LetterTally[],
  times: number,
): LearnProgress => (
  Array.from({ length: times }).reduce<LearnProgress>(current => apply(current, tallies), progress)
);

describe.each(LANGUAGE_NAMES)('the %s curriculum', language => {
  const {
    alphabet, order, maxLevel, alphabetLevel,
  } = COURSES[language];

  it('starts with a handful of letters and adds one per level', () => {
    expect(lettersForLevel(1, language)).toStrictEqual(order.slice(0, INITIAL_LETTERS));
    expect(lettersForLevel(2, language)).toStrictEqual(order.slice(0, INITIAL_LETTERS + 1));
    expect(lettersForLevel(2, language)).toContain(nextLetter(1, language));
  });

  it('runs out at the end of the curriculum rather than past it', () => {
    expect(lettersForLevel(maxLevel, language)).toStrictEqual(order);
    expect(lettersForLevel(maxLevel + 5, language)).toStrictEqual(order);
    expect(nextLetter(maxLevel, language)).toBeNull();
  });

  it('finishes the alphabet first, then opens capitals, then the marks', () => {
    expect(lettersForLevel(alphabetLevel, language)).toStrictEqual(alphabet);
    expect(nextLetter(alphabetLevel, language)).toBe(CAPITALS);
  });

  it('teaches each unit once, as a single character', () => {
    expect(_.uniq(order)).toStrictEqual(order);
    expect(order.filter(unit => [...unit].length !== 1)).toStrictEqual([]);
  });

  // a unit nobody can type would hold its level for good
  it('teaches nothing a layout of the language has no key for', () => {
    keyboards.filter(layout => layout.language === language).forEach(({ name, keys }) => {
      const typable = order.filter(unit => unit === CAPITALS
        || keys.some(({ key, shiftKey }) => key === unit || shiftKey === unit));

      expect(typable, name).toStrictEqual(order);
    });
  });
});

describe('the courses', () => {
  it('order each alphabet by frequency, and russian ends on ё', () => {
    expect(COURSES.english.alphabet.join('')).toBe('etaoinsrhdlucmfywgpbvkxjqz');
    expect(COURSES.russian.alphabet.join('')).toBe('оеаинтсрвлкмдпуяыьгзбчйхжшюцщэфъё');
    expect(COURSES.german.alphabet.join('')).toBe('enristadhulgcmobfwkzvpüäöjßyxq');
  });

  it('follow it with the marks each language sets, russian and german with no apostrophe', () => {
    expect(COURSES.english.marks).toStrictEqual([CAPITALS, '.', ',', '\'', '-', '?']);
    expect(COURSES.russian.marks).toStrictEqual([CAPITALS, ',', '.', '-', '?']);
    expect(COURSES.german.marks).toStrictEqual([CAPITALS, ',', '.', '-', '?']);
  });

  it('come to 28 levels in english, 34 in russian and 31 in german', () => {
    expect([COURSES.english.maxLevel, COURSES.english.alphabetLevel]).toStrictEqual([28, 22]);
    expect([COURSES.russian.maxLevel, COURSES.russian.alphabetLevel]).toStrictEqual([34, 29]);
    expect([COURSES.german.maxLevel, COURSES.german.alphabetLevel]).toStrictEqual([31, 26]);
  });

  // the marks are in both, and the progress of one must not unlock anything in the other
  it('count a level against the course it is in', () => {
    const russianLetters = lettersForLevel(1, 'russian');
    const done = applyLesson(start, clean(russianLetters), 'russian');

    expect(done.level).toBeGreaterThan(1);
    expect(applyLesson(start, clean(russianLetters), 'english').level).toBe(1);
  });

  it('reads a capital as its letter and Shift, and anything else as itself', () => {
    expect(unitsOf('E')).toStrictEqual(['e', CAPITALS]);
    expect(unitsOf('Ё')).toStrictEqual(['ё', CAPITALS]);
    expect(unitsOf('e')).toStrictEqual(['e']);
    expect(unitsOf('.')).toStrictEqual(['.']);
    expect(unitsOf('?')).toStrictEqual(['?']);
    expect(unitsOf('Ä')).toStrictEqual(['ä', CAPITALS]);
    expect(unitsOf('ß')).toStrictEqual(['ß']);
  });

  // ß in capitals is SS, two letters on one cap, and Shift on its key types ? anyway
  it('draws a letter as its capital, and ß as itself', () => {
    expect(['e', 'ё', 'ä', 'ß', '.'].map(capitalOf)).toStrictEqual(['E', 'Ё', 'Ä', 'ß', '.']);
  });
});

describe('mastery', () => {
  it('eases in rather than being earned in two keystrokes', () => {
    const early = apply(start, clean(['e'], 2));

    expect(early.letters[0].accuracy, 'typed perfectly').toBe(1);
    expect(masteryOf(early.letters, 'e'), 'but hardly typed').toBeLessThan(MASTERY_THRESHOLD);

    const enough = apply(start, clean(['e']));

    expect(masteryOf(enough.letters, 'e')).toBe(100);
  });

  it('follows recent lessons, so an old mistake fades', () => {
    const bad = apply(start, [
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
    const solid = apply(start, clean(['e']));

    const once = apply(solid, [{ character: 'e', typed: 1, mistakes: 1 }]);

    expect(masteryOf(once.letters, 'e'), 'one slip is one keystroke of evidence')
      .toBeGreaterThanOrEqual(MASTERY_THRESHOLD);

    const often = apply(solid, [
      { character: 'e', typed: LESSON_EVIDENCE, mistakes: LESSON_EVIDENCE },
    ]);

    expect(masteryOf(often.letters, 'e'), 'a lesson of slips is a lesson of them')
      .toBeLessThan(MASTERY_THRESHOLD);
  });

  it('keeps the totals whatever the score does', () => {
    const first = apply(start, [{ character: 'e', typed: 10, mistakes: 3 }]);
    const second = apply(first, [{ character: 'e', typed: 4, mistakes: 0 }]);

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

  // otherwise a score lifted over the threshold leaves the next letter shut until a lesson comes
  // round
  it('works the level out again with the scores, and never lowers it', () => {
    const under = (character: string): LetterMastery => ({
      character, typed: MASTERY_SAMPLES, mistakes: 0, accuracy: 1, timed: 0, ms: 0, mastery: 0,
    });
    const saved = { level: 1, letters: unlockedAt(1).slice(WEAK_ALLOWED).map(under) };

    expect(rescoreProgress(saved, 'english').level).toBe(2);
    expect(rescoreProgress({ level: 3, letters: [] }, 'english').level).toBe(3);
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
    const solid = apply(start, clean(['e']));

    // the slowest a reach can count for, which is what a pause mid-word now comes to
    const once = apply(solid, timedAt('e', REACH_CEILING_MS, 1));

    expect(masteryOf(once.letters, 'e'), 'one slow reach is one reach of evidence')
      .toBeGreaterThanOrEqual(MASTERY_THRESHOLD);
  });

  it('leaves the reach alone when a lesson times nothing', () => {
    const timed = apply(start, timedAt('e', 2 * REACH_TARGET_MS));
    const drilled = apply(timed, clean(['e'], 20));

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
  it('unlocks the next letter once no more than one is under the line', () => {
    const [first, second, ...rest] = unlockedAt(1);

    const partial = apply(start, clean(rest));

    expect(partial.level, 'two letters are still untouched').toBe(1);

    const opened = apply(partial, clean([second]));

    expect(opened.level, 'one still is, and it does not hold the next one').toBe(2);
    expect(unlockedAt(opened.level)).toContain(nextLetter(1, 'english'));

    // the new letter is under the line as well, so now two are and nothing more opens
    expect(apply(opened, clean(rest)).level).toBe(2);
    expect(apply(opened, clean([first])).level, 'either of the two lets the next one in').toBe(3);
  });

  it('opens as many at once as a lesson has made room for', () => {
    const { level } = apply(start, clean(unlockedAt(1)));

    expect(level, 'nothing was left under the line').toBe(2 + WEAK_ALLOWED);
  });

  it('never takes a level back when a letter slips', () => {
    const complete = apply(start, clean(unlockedAt(1)));

    const slipped = drill(
      complete,
      [{ character: unlockedAt(1)[0], typed: 10, mistakes: 10 }],
      5,
    );

    expect(masteryOf(slipped.letters, unlockedAt(1)[0])).toBeLessThan(MASTERY_THRESHOLD);
    expect(slipped.level, 'the letter it unlocked stays unlocked').toBe(complete.level);
  });

  it('stops at the last level', () => {
    const everything = drill({ level: english.maxLevel, letters: [] }, clean(english.order), 2);

    expect(everything.level).toBe(english.maxLevel);
  });

  it('is over once an exam that was due is passed, and stays over', () => {
    const learnt = drill({ level: english.maxLevel, letters: [] }, clean(english.order), 2);
    const passing = timedAt('e', EXAM_REACH_MS);
    const sit = (progress: LearnProgress, tallies: LetterTally[]) => (
      applyLesson(progress, tallies, 'english', true)
    );

    expect(isExamDue(learnt, 'english')).toBe(true);
    expect(apply(learnt, passing).finished, 'any other lesson is not one').toBeFalsy();
    expect(sit(start, passing).finished, 'nor is one sent before it was due').toBeFalsy();

    const finished = sit(learnt, passing);

    expect(finished.finished).toBe(true);
    expect(isExamDue(finished, 'english')).toBe(false);
    expect(
      sit(finished, [{ character: 'e', typed: 10, mistakes: 10 }]).finished,
      'a bad lesson later does not take it back',
    ).toBe(true);
  });

  it('waits for the last letter before the exam, and no longer for the last level', () => {
    const [weak, ...rest] = english.order;
    const open = drill({ level: english.maxLevel, letters: [] }, clean(rest), 2);

    expect(open.level).toBe(english.maxLevel);
    expect(isExamDue(open, 'english'), `${weak} is still under the line`).toBe(false);
  });

  it('judges an exam by the figures it shows', () => {
    const of = (mistakes: number, ms: number) => examResult([{
      character: 'e', typed: 1000, mistakes, timed: 100, totalMs: 100 * ms,
    }]);

    expect(of(54, EXAM_REACH_MS)).toStrictEqual({
      accuracy: EXAM_ACCURACY, ms: EXAM_REACH_MS, passed: true,
    });
    expect(of(60, EXAM_REACH_MS).passed, 'too many misses').toBe(false);
    expect(of(0, EXAM_REACH_MS + 1).passed, 'too slow').toBe(false);
    expect(examResult(clean(['e'])).passed, 'never timed').toBe(false);
  });
});

// what a browser kept, offered to an account on its first signed-in page. the copy is the
// visitor's own to edit, and what passes here is written into rows every later lesson folds into
describe('a course a browser kept', () => {
  const letter = (character: string, fields: Partial<LetterMastery> = {}): LetterMastery => ({
    character, typed: 120, mistakes: 6, accuracy: 0.95, timed: 100, ms: 400, mastery: 0, ...fields,
  });

  const kept = (fields: Record<string, unknown>) => ({
    level: 3, letters: [letter('e')], ...fields,
  });

  it('comes across with its level and its scores worked out again', () => {
    const course = keptCourse(kept({ letters: [letter('e', { mastery: 100 })] }), 'english');

    expect(course?.level).toBe(3);
    expect(course?.letters).toStrictEqual(rescore([letter('e')]));
    expect(course?.letters[0].mastery, 'the score sent is not the score kept').not.toBe(100);
  });

  it('takes nothing that is not a course, or that an account already has', () => {
    [null, 'level 9', [], { level: 0 }, { level: 2.5 }, { level: '3' }].forEach(value => {
      expect(keptCourse(value, 'english'), JSON.stringify(value)).toBeNull();
    });

    expect(keptCourse({ level: 1, letters: [] }, 'english'), 'a course never started').toBeNull();
  });

  it('stops at the last level, and counts the exam only there', () => {
    expect(keptCourse(kept({ level: 999 }), 'english')?.level).toBe(english.maxLevel);
    expect(keptCourse(kept({ finished: true }), 'english')?.finished).toBe(false);
    expect(keptCourse(kept({ level: english.maxLevel, finished: true }), 'english')?.finished)
      .toBe(true);
  });

  it('leaves behind a letter this course could not have scored, and keeps the rest', () => {
    const bad = [
      letter('ж'),
      letter('e', { mistakes: 121 }),
      letter('e', { accuracy: 1.5 }),
      letter('e', { typed: -1 }),
      letter('e', { timed: 115 }),
      letter('e', { ms: 2 ** 31 }),
      letter('e', { typed: 1.5 }),
      { character: 'e' },
      'e',
    ];

    const course = keptCourse(kept({ letters: [...bad, letter('t')] }), 'english');

    expect(course?.letters.map(({ character }) => character)).toStrictEqual(['t']);
  });

  it('keeps one row per letter', () => {
    const twice = [letter('e'), letter('e', { typed: 300 })];
    const course = keptCourse(kept({ letters: twice }), 'english');

    expect(course?.letters).toHaveLength(1);
    expect(course?.letters[0].typed).toBe(120);
  });

  it('reads a letter saved before the reach was timed', () => {
    const old = _.omit(letter('e'), ['timed', 'ms']);

    expect(keptCourse(kept({ letters: [old] }), 'english')?.letters).toHaveLength(1);
  });
});
