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

import { applyLesson } from '../../constants/learn.ts';
import type { LearnProgress, LetterMastery, LetterTally } from '../../constants/learn.ts';

const letterRow = {
  character: learnLetters.character,
  typed: learnLetters.typed,
  mistakes: learnLetters.mistakes,
  accuracy: learnLetters.accuracy,
  mastery: learnLetters.mastery,
};

// an account with no row anywhere is at level 1 with nothing typed, which is exactly what the
// defaults describe — so nothing is inserted until there is something to record
export const getLearnProgress = async (userId: string): Promise<LearnProgress> => {
  const [progress] = await db
    .select({ level: learnProgress.level })
    .from(learnProgress)
    .where(eq(learnProgress.userId, userId));

  const letters: LetterMastery[] = await db
    .select(letterRow)
    .from(learnLetters)
    .where(eq(learnLetters.userId, userId));

  return { level: progress?.level ?? 1, letters };
};

// one lesson's touches, folded in and written back. the whole letter set is upserted rather
// than only the letters the lesson touched, which costs a handful of rows and buys the one
// thing worth having here: what is stored is exactly what applyLesson answered, so the
// browser's optimistic copy and this table can never drift apart by a rounding step.
//
// not a transaction of the two writes' own accord: a lesson is a few dozen keystrokes and the
// worst a half-applied one can do is lose them. it is one so that a level unlocking is never
// visible before the scores that unlocked it
export const saveLearnLesson = async (
  userId: string,
  tallies: LetterTally[],
): Promise<LearnProgress> => {
  const next = applyLesson(await getLearnProgress(userId), tallies);

  await db.transaction(async tx => {
    await tx
      .insert(learnProgress)
      .values({ userId, level: next.level })
      .onConflictDoUpdate({
        target: learnProgress.userId,
        set: { level: next.level },
      });

    if (!next.letters.length) {
      return;
    }

    await tx
      .insert(learnLetters)
      .values(next.letters.map(letter => ({ userId, ...letter })))
      .onConflictDoUpdate({
        target: [learnLetters.userId, learnLetters.character],
        set: {
          typed: sql`excluded.typed`,
          mistakes: sql`excluded.mistakes`,
          accuracy: sql`excluded.accuracy`,
          mastery: sql`excluded.mastery`,
        },
      });
  });

  return next;
};
