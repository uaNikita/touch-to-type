// where a finished race is kept, and the only part of the mode that outlives the process. the
// races themselves live in memory behind controllers/modes/race/store.mts and are forgotten a
// minute after the flag; a result is the one thing worth keeping, so it is the one thing written.
//
// only a signed-in racer gets a row, on the same terms as a typing session: /race/laps is behind
// an account, so keeping an anonymous visitor's races would be collecting typing nobody is ever
// shown. what they get instead is the full result on screen at the flag.

import { desc, eq } from 'drizzle-orm';

import db from '../database.mts';
import { raceResults, texts } from '../schema.mts';

// one racer's result, as Race.end() has it. the animal is passed rather than derived: it is
// drawn at random from whatever the race had left, so what somebody raced as is a fact about
// that race and nothing can be asked for it again afterwards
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

// one insert for the whole field. `onConflictDoNothing` against the unique on (user, race) is
// what makes a retry harmless — a race is only ever written once today, but nothing about this
// call site guarantees that forever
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
  // what was being typed, so a lap says which piece of writing it was rather than only how it
  // went. null once a text is retired, which is what the foreign key's ON DELETE SET NULL leaves
  text: string | null;
}

// the visitor's own races, most recent first. the join is the text itself rather than its id:
// this is a page about what happened, and a row id is not a thing anybody recognises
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
