// the learn mode's progress: reads what an account has earned, folds a finished lesson into it and
// answers with the result. the lessons themselves are generated in the browser.
//
// the arithmetic is constants/learn.ts, which the browser applies as well, so what this stores is
// what the page already shows

import { and, eq, sql } from 'drizzle-orm';
import * as _ from 'lodash-es';

import db from '../database.mts';
import { learnLetters, learnProgress } from '../schema.mts';

import { applyLesson, rescoreProgress } from '../../constants/learn.ts';
import type {
  LearnProgress, LetterMastery, LetterTally, ProgressByLanguage,
} from '../../constants/learn.ts';
import { LANGUAGE_NAMES } from '../../constants/languages/types.ts';
import type { LanguageName } from '../../constants/languages/types.ts';

const letterRow = {
  language: learnLetters.language,
  character: learnLetters.character,
  typed: learnLetters.typed,
  mistakes: learnLetters.mistakes,
  accuracy: learnLetters.accuracy,
  timed: learnLetters.timed,
  ms: learnLetters.ms,
  mastery: learnLetters.mastery,
};

const courseRow = {
  language: learnProgress.language,
  level: learnProgress.level,
  finished: learnProgress.finished,
};

// the pool or a transaction on it: inside a transaction, a read on `db` runs on a different
// connection and so outside it
type Queryable = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

// a course with no row is at level 1 with nothing typed, so nothing is inserted until there is
// something to record
const courseFrom = (
  courses: { language: LanguageName; level: number; finished: boolean }[],
  letters: (LetterMastery & { language: LanguageName })[],
  language: LanguageName,
): LearnProgress => {
  const course = courses.find(row => row.language === language);

  return rescoreProgress({
    level: course?.level ?? 1,
    finished: course?.finished ?? false,
    // the stored columns catch up at the next lesson, which upserts the whole set
    letters: letters
      .filter(row => row.language === language)
      .map(row => _.omit(row, 'language')),
  }, language);
};

// every course, since the layout, and the course with it, can change on any page
export const getLearnProgress = async (
  userId: string,
): Promise<ProgressByLanguage> => {
  const [courses, letters] = await Promise.all([
    db
      .select(courseRow)
      .from(learnProgress)
      .where(eq(learnProgress.userId, userId)),
    db
      .select(letterRow)
      .from(learnLetters)
      .where(eq(learnLetters.userId, userId)),
  ]);

  return Object.fromEntries(LANGUAGE_NAMES.map(language => (
    [language, courseFrom(courses, letters, language)]
  ))) as ProgressByLanguage;
};

// one course, read inside the transaction that is about to write it
const getCourseProgress = async (
  userId: string,
  language: LanguageName,
  on: Queryable,
): Promise<LearnProgress> => {
  const courses = await on
    .select(courseRow)
    .from(learnProgress)
    .where(and(eq(learnProgress.userId, userId), eq(learnProgress.language, language)));

  const letters = await on
    .select(letterRow)
    .from(learnLetters)
    .where(and(eq(learnLetters.userId, userId), eq(learnLetters.language, language)));

  return courseFrom(courses, letters, language);
};

// one lesson's touches, folded in and written back. the whole letter set is upserted rather than
// only the letters touched, so that what is stored is exactly what applyLesson answered. a
// transaction, so that a level unlocking is never visible before the scores that unlocked it.
//
// **the read is inside it, behind a row lock.** `applyLesson` folds onto what is already stored, so
// two lessons landing together (two tabs, or a retried POST) would otherwise both fold onto the
// same state, and the second write would replace the first.
//
// the row is inserted before it is locked because `for update` locks nothing when there is no row
export const saveLearnLesson = async (
  userId: string,
  language: LanguageName,
  tallies: LetterTally[],
  exam: boolean,
): Promise<LearnProgress> => db.transaction(async tx => {
  const course = and(eq(learnProgress.userId, userId), eq(learnProgress.language, language));

  await tx
    .insert(learnProgress)
    .values({ userId, language, level: 1 })
    .onConflictDoNothing();

  await tx
    .select({ level: learnProgress.level })
    .from(learnProgress)
    .where(course)
    .for('update');

  const next = applyLesson(await getCourseProgress(userId, language, tx), tallies, language, exam);

  await tx
    .update(learnProgress)
    .set({ level: next.level, finished: next.finished })
    .where(course);

  if (next.letters.length) {
    await tx
      .insert(learnLetters)
      .values(next.letters.map(letter => ({ userId, language, ...letter })))
      .onConflictDoUpdate({
        target: [learnLetters.userId, learnLetters.language, learnLetters.character],
        set: {
          typed: sql`excluded.typed`,
          mistakes: sql`excluded.mistakes`,
          accuracy: sql`excluded.accuracy`,
          timed: sql`excluded.timed`,
          ms: sql`excluded.ms`,
          mastery: sql`excluded.mastery`,
        },
      });
  }

  return next;
});

// a course started over, at the visitor's own asking: the one way a level goes down.
//
// the course row stays, at level 1. a course with no row is one the account has not made its own,
// and `carryLearnProgress` would fill it from the next browser still holding an old copy. the
// upsert also takes the row's lock, so a lesson saving in another tab lands wholly before the reset
// or wholly after it
export const resetLearnCourse = async (
  userId: string,
  language: LanguageName,
): Promise<LearnProgress> => db.transaction(async tx => {
  await tx
    .insert(learnProgress)
    .values({ userId, language, level: 1 })
    .onConflictDoUpdate({
      target: [learnProgress.userId, learnProgress.language],
      set: { level: 1, finished: false },
    });

  await tx
    .delete(learnLetters)
    .where(and(eq(learnLetters.userId, userId), eq(learnLetters.language, language)));

  return getCourseProgress(userId, language, tx);
});

// the courses a browser kept before its visitor had an account, each taken only where the account
// has no row for that language: what was typed on the account is never replaced.
//
// the insert is the check. `on conflict do nothing` answers with a row only where it wrote one, so
// two tabs carrying at once, or a lesson saved a moment earlier, cannot both claim one course.
// answers with the languages it took
export const carryLearnProgress = async (
  userId: string,
  courses: Partial<ProgressByLanguage>,
): Promise<LanguageName[]> => db.transaction(async tx => {
  const carried: LanguageName[] = [];

  for (const [language, course] of Object.entries(courses) as [LanguageName, LearnProgress][]) {
    const [taken] = await tx
      .insert(learnProgress)
      .values({
        userId, language, level: course.level, finished: course.finished ?? false,
      })
      .onConflictDoNothing()
      .returning({ language: learnProgress.language });

    if (!taken) {
      continue;
    }

    if (course.letters.length) {
      await tx
        .insert(learnLetters)
        .values(course.letters.map(letter => ({ userId, language, ...letter })));
    }

    carried.push(language);
  }

  return carried;
});
