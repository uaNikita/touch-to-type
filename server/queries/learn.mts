// the learn mode's progress, and the server's whole share of the mode: it reads what an
// account has earned, folds a finished lesson into it, and answers with the result. it does
// not generate lessons — the browser does that, out of the letters and scores it is given
// here, because a lesson is a rendering decision and needs no round trip.
//
// the arithmetic is constants/learn.ts, imported rather than reimplemented. that module is the
// contract between the two halves: the browser applies it optimistically so the bar moves with
// the keystroke that finished the lesson, and what this stores is what the browser then shows.

import { eq, sql } from 'drizzle-orm';

import db from '../database.mts';
import { learnLetters, learnProgress } from '../schema.mts';

import { applyLesson, rescore } from '../../constants/learn.ts';
import type { LearnProgress, LetterMastery, LetterTally } from '../../constants/learn.ts';

const letterRow = {
  character: learnLetters.character,
  typed: learnLetters.typed,
  mistakes: learnLetters.mistakes,
  accuracy: learnLetters.accuracy,
  timed: learnLetters.timed,
  ms: learnLetters.ms,
  mastery: learnLetters.mastery,
};

// either the pool or a transaction on it. `saveLearnLesson` has to read through its own
// transaction — a read on `db` runs on a different connection and so outside it
type Queryable = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

// an account with no row anywhere is at level 1 with nothing typed, which is exactly what the
// defaults describe — so nothing is inserted until there is something to record
export const getLearnProgress = async (
  userId: string,
  on: Queryable = db,
): Promise<LearnProgress> => {
  const [progress] = await on
    .select({ level: learnProgress.level })
    .from(learnProgress)
    .where(eq(learnProgress.userId, userId));

  const letters: LetterMastery[] = await on
    .select(letterRow)
    .from(learnLetters)
    .where(eq(learnLetters.userId, userId));

  // the stored column catches up at the next lesson, which upserts the whole set
  return { level: progress?.level ?? 1, letters: rescore(letters) };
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
  tallies: LetterTally[],
): Promise<LearnProgress> => db.transaction(async tx => {
  await tx
    .insert(learnProgress)
    .values({ userId, level: 1 })
    .onConflictDoNothing();

  await tx
    .select({ level: learnProgress.level })
    .from(learnProgress)
    .where(eq(learnProgress.userId, userId))
    .for('update');

  const next = applyLesson(await getLearnProgress(userId, tx), tallies);

  await tx
    .insert(learnProgress)
    .values({ userId, level: next.level })
    .onConflictDoUpdate({
      target: learnProgress.userId,
      set: { level: next.level },
    });

  if (next.letters.length) {
    await tx
      .insert(learnLetters)
      .values(next.letters.map(letter => ({ userId, ...letter })))
      .onConflictDoUpdate({
        target: [learnLetters.userId, learnLetters.character],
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
