// where a finished race is kept: the races themselves live in memory, and are forgotten a minute
// after the flag.
//
// only a signed-in racer gets a row, on the same terms as a typing session: /race/laps is behind an
// account, so anything else would be collecting typing nobody is ever shown

import { desc, eq } from 'drizzle-orm';

import db from '../database.mts';
import { raceResults, texts } from '../schema.mts';

// one racer's result, as Race.results() has it. the animal is passed because it was drawn at
// random, and nothing can be asked for it again
export interface RaceResult {
  userId: string;
  raceId: string;
  textId: number;
  animal: string;
  place: number;
  fieldSize: number;
  // absent for a racer who never reached the flag
  timeMs?: number;
  progress: number;
}

// one insert for the whole field. `onConflictDoNothing` against the unique on (user, race) makes a
// retry harmless
export const saveRaceResults = async (results: RaceResult[]) => {
  if (!results.length) {
    return;
  }

  const finishedAt = new Date();

  await db
    .insert(raceResults)
    .values(results.map(result => ({ ...result, finishedAt })))
    .onConflictDoNothing();
};

export interface LapRow {
  raceId: string;
  animal: string;
  place: number;
  fieldSize: number;
  timeMs: number | null;
  progress: number;
  finishedAt: Date;
  // null once a text is retired, which is what the foreign key's ON DELETE SET NULL leaves
  text: string | null;
}

// the visitor's own races, most recent first
export const getLaps = (userId: string, limit: number): Promise<LapRow[]> => db
  .select({
    raceId: raceResults.raceId,
    animal: raceResults.animal,
    place: raceResults.place,
    fieldSize: raceResults.fieldSize,
    timeMs: raceResults.timeMs,
    progress: raceResults.progress,
    finishedAt: raceResults.finishedAt,
    text: texts.content,
  })
  .from(raceResults)
  .leftJoin(texts, eq(texts.id, raceResults.textId))
  .where(eq(raceResults.userId, userId))
  .orderBy(desc(raceResults.finishedAt))
  .limit(limit);
