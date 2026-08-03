// the statistic queries, and the reason the migration was worth doing: blocks/StatisticPage
// currently receives every session a visitor has ever typed, with every keystroke of each,
// and sums them in the browser on every filter change. these do the summing in postgres and
// answer with the two row sets the page actually draws.
//
// nothing calls this yet — it lands before the controllers that will, so it can be checked
// against real rows on its own.

import { and, eq, gt, lt, sql } from 'drizzle-orm';

import db from '../database.mts';
import { presses, typingSessions } from '../schema.mts';

import type { Session, UserMode } from '../../constants/defaultState.ts';

// what the page's own filter panel offers. mode and keyboard are exact matches; the two
// dates bound the session rather than the individual keystrokes
export interface StatisticFilter {
  mode?: UserMode;
  keyboard?: string;
  from?: Date;
  to?: Date;
}

// one row per session. `speed` and `durability` are left to the caller: both are arithmetic
// on these four fields, and the page already derives its date label from startedAt anyway
export interface SessionRow {
  startedAt: Date;
  endedAt: Date;
  hits: number;
  typos: number;
}

export interface CharacterRow {
  character: string;
  hits: number;
  typos: number;
}

const DAY = 24 * 60 * 60 * 1000;

// the comparisons the page makes today, kept exactly: `from` is strictly greater and tests
// the start, while `to` tests the end against the *end* of that day — so picking one date
// for both includes everything typed on it. neither is an accident worth 'fixing' here,
// because the charts would silently change what they show
const where = (userId: string, filter: StatisticFilter) => and(
  eq(typingSessions.userId, userId),
  filter.mode ? eq(typingSessions.mode, filter.mode) : undefined,
  filter.keyboard ? eq(typingSessions.keyboard, filter.keyboard) : undefined,
  filter.from ? gt(typingSessions.startedAt, filter.from) : undefined,
  filter.to ? lt(typingSessions.endedAt, new Date(filter.to.getTime() + DAY)) : undefined,
);

// coalesced because a session with no keystrokes left-joins to nulls, and the charts want a
// number. `::int` so pg's bigint sum does not arrive as a string
const summed = {
  hits: sql<number>`coalesce(sum(${presses.hits}), 0)::int`,
  typos: sql<number>`coalesce(sum(${presses.typos}), 0)::int`,
};

export const getSessionRows = (
  userId: string,
  filter: StatisticFilter = {},
): Promise<SessionRow[]> => db
  .select({
    startedAt: typingSessions.startedAt,
    endedAt: typingSessions.endedAt,
    ...summed,
  })
  .from(typingSessions)
  .leftJoin(presses, eq(presses.sessionId, typingSessions.id))
  .where(where(userId, filter))
  .groupBy(typingSessions.id, typingSessions.startedAt, typingSessions.endedAt)
  .orderBy(typingSessions.startedAt);

// the one that used to be a per-character reduce over the whole history in the browser
export const getCharacterRows = (
  userId: string,
  filter: StatisticFilter = {},
): Promise<CharacterRow[]> => db
  .select({
    character: presses.character,
    ...summed,
  })
  .from(presses)
  .innerJoin(typingSessions, eq(presses.sessionId, typingSessions.id))
  .where(where(userId, filter))
  .groupBy(presses.character)
  .orderBy(presses.character);

// the client saves the session it is in repeatedly as it goes, keyed by its start — which is
// what the unique on (user_id, started_at) is for. one transaction, because a session and its
// keystrokes must never land apart
export const saveTypingSession = (userId: string, session: Session) => db.transaction(
  async tx => {
    const [row] = await tx
      .insert(typingSessions)
      .values({
        userId,
        keyboard: session.keyboard,
        mode: session.mode,
        startedAt: new Date(session.start),
        endedAt: new Date(session.end),
      })
      .onConflictDoUpdate({
        target: [typingSessions.userId, typingSessions.startedAt],
        set: { endedAt: new Date(session.end) },
      })
      .returning({ id: typingSessions.id });

    if (!session.presses.length) {
      return;
    }

    // absent meant zero in the document this replaced, and the columns say zero
    await tx
      .insert(presses)
      .values(session.presses.map(press => ({
        sessionId: row.id,
        character: press.character,
        hits: press.hits ?? 0,
        typos: press.typos ?? 0,
      })))
      .onConflictDoUpdate({
        target: [presses.sessionId, presses.character],
        set: {
          hits: sql`excluded.hits`,
          typos: sql`excluded.typos`,
        },
      });
  },
);
