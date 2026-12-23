// the learn mode's progress, and the server's whole share of the mode: it reads what an
// account has earned, folds a finished lesson into it, and answers with the result. it does
// not generate lessons — the browser does that, out of the letters and scores it is given
// here, because a lesson is a rendering decision and needs no round trip.
//
// the arithmetic is constants/learn.ts, imported rather than reimplemented. that module is the
// contract between the two halves: the browser applies it optimistically so the bar moves with
// the keystroke that finished the lesson, and what this stores is what the browser then shows.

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

// either the pool or a transaction on it. `saveLearnLesson` has to read through its own
// transaction — a read on `db` runs on a different connection and so outside it
type Queryable = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

// an account with no row anywhere is at level 1 with nothing typed, which is exactly what the
// defaults describe — so nothing is inserted until there is something to record, and a course
// never opened has no rows at all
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

// every course, which is what the hydration payload carries: the layout can change on any page,
// and the course it switches to has to be in hand already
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

// one lesson's touches, folded in and written back. the whole letter set is upserted rather
// than only the letters the lesson touched, which costs a handful of rows and buys the one
// thing worth having here: what is stored is exactly what applyLesson answered, so the
// browser's optimistic copy and this table can never drift apart by a rounding step.
//
// not a transaction of the two writes' own accord: a lesson is a few dozen keystrokes and the
// worst a half-applied one can do is lose them. it is one so that a level unlocking is never
// visible before the scores that unlocked it.
//
// **the read is inside it, behind a row lock, and that is the whole of what makes the promise
// above true.** `applyLesson` folds onto what is already stored, so this is a read-modify-write
// — and read outside the transaction, two lessons landing together (two tabs, or a retried
// POST) both folded onto the same state and the second write replaced the first. one lesson's
// keystrokes were dropped, and a level the first unlocked could be rolled back.
//
// the row is inserted before it is locked because `for update` locks nothing when there is no
// row, and an account is at level 1 with no row at all until its first lesson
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

// a course started over, at the visitor's own asking: level 1, no letter scores, the exam not
// passed. the one way a level goes down, and the one way `finished` is taken back.
//
// the course row stays, at level 1, rather than going with the letters. a course with no row is
// one the account has not made its own, and `carryLearnProgress` would then fill it from the next
// browser that signs in still holding an old copy — the progress the visitor just threw away.
// the upsert also takes the row's lock, so a lesson saving in another tab lands wholly before
// the reset or wholly after it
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
// has no row of its own for that language. a course with a row is left exactly as it is: it was
// typed on the account, and a browser the account signs into does not get to replace it.
//
// the insert is the check. `on conflict do nothing` answers with a row only where it wrote one, so
// two tabs carrying at once, or a lesson saved a moment earlier, cannot both claim one course —
// and the letters go in only behind a row this call made. answers with the languages it took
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
