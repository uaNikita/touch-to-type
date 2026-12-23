// the statistic queries. they do the summing in postgres and answer with the row sets the page
// actually draws, rather than handing the browser every keystroke to sum.

import { and, desc, eq, gt, lt, sql } from 'drizzle-orm';

import db from '../database.mts';
import { pressConfusions, presses, typingSessions } from '../schema.mts';

import type { Session, UserMode } from '../../constants/defaultState.ts';
import type { Run } from '../../constants/metrics.ts';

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
  // which mode produced the session. the speed chart draws one series per mode, because the
  // three measure different things and a single mixed series moves when the visitor changes
  // mode rather than when their typing improves
  mode: UserMode;
}

export interface CharacterRow {
  character: string;
  hits: number;
  typos: number;
  // summed time-to-press, so the average is totalMs / (hits + typos). a key typed correctly but
  // slowly is invisible in the two counts beside it
  totalMs: number;
}

// what arrived instead of what was asked for, summed over the sessions in range. `presses` can
// say a character was missed twelve times; only this says eleven of them were the neighbour
export interface ConfusionRow {
  expected: string;
  actual: string;
  count: number;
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
    mode: typingSessions.mode,
    ...summed,
  })
  .from(typingSessions)
  .leftJoin(presses, eq(presses.sessionId, typingSessions.id))
  .where(where(userId, filter))
  .groupBy(
    typingSessions.id,
    typingSessions.startedAt,
    typingSessions.endedAt,
    typingSessions.mode,
  )
  .orderBy(typingSessions.startedAt);

// the one that used to be a per-character reduce over the whole history in the browser
export const getCharacterRows = (
  userId: string,
  filter: StatisticFilter = {},
): Promise<CharacterRow[]> => db
  .select({
    character: presses.character,
    ...summed,
    totalMs: sql<number>`coalesce(sum(${presses.totalMs}), 0)::int`,
  })
  .from(presses)
  .innerJoin(typingSessions, eq(presses.sessionId, typingSessions.id))
  .where(where(userId, filter))
  .groupBy(presses.character)
  .orderBy(presses.character);

// ordered by the count so the page can take the top pair per character off the front. there are
// at most a few hundred pairs a visitor has ever produced, which is why nothing is capped here —
// a limit would quietly drop the one pair a rarely-typed character has
export const getConfusionRows = (
  userId: string,
  filter: StatisticFilter = {},
): Promise<ConfusionRow[]> => db
  .select({
    expected: pressConfusions.expected,
    actual: pressConfusions.actual,
    count: sql<number>`sum(${pressConfusions.count})::int`,
  })
  .from(pressConfusions)
  .innerJoin(typingSessions, eq(pressConfusions.sessionId, typingSessions.id))
  .where(where(userId, filter))
  .groupBy(pressConfusions.expected, pressConfusions.actual)
  .orderBy(sql`sum(${pressConfusions.count}) desc`);

// the time typed in each quarter of an hour, for the practice calendar. the browser folds these
// into the visitor's own days, since no request says which zone it came from; a quarter is the
// coarsest slot that still lands every session on the right day, because every zone in use is a
// whole number of quarters off utc — nepal's +5:45 included
export interface PracticeSlot {
  // when the quarter starts, in ms since the epoch
  at: number;
  ms: number;
}

const quarter = sql`date_bin(
  '15 minutes', ${typingSessions.startedAt}, timestamptz '2000-01-01 00:00+00')`;

export const getPracticeSlots = (userId: string, since: Date): Promise<PracticeSlot[]> => db
  .select({
    // float8 rather than a bigint, which pg would hand over as a string
    at: sql<number>`(extract(epoch from ${quarter}) * 1000)::float8`,
    ms: sql<number>`(sum(extract(epoch from
      ${typingSessions.endedAt} - ${typingSessions.startedAt})) * 1000)::int`,
  })
  .from(typingSessions)
  .where(and(eq(typingSessions.userId, userId), gt(typingSessions.startedAt, since)))
  .groupBy(quarter)
  .orderBy(quarter);

// a mode's last finished runs, oldest first, which is what the arrow beside each figure on the
// typing screen is read from. a row is one run in both modes that have one — a lesson or a
// passage — so a session's own clock and keystrokes are that run's
export const getRecentRuns = async (
  userId: string,
  mode: Extract<UserMode, 'learn' | 'practice'>,
  limit: number,
): Promise<Run[]> => {
  const rows = await db
    .select({
      ms: sql<number>`(extract(epoch from
        ${typingSessions.endedAt} - ${typingSessions.startedAt}) * 1000)::int`,
      ...summed,
    })
    .from(typingSessions)
    .leftJoin(presses, eq(presses.sessionId, typingSessions.id))
    .where(and(eq(typingSessions.userId, userId), eq(typingSessions.mode, mode)))
    .groupBy(typingSessions.id, typingSessions.startedAt, typingSessions.endedAt)
    .orderBy(desc(typingSessions.startedAt))
    .limit(limit);

  return rows.reverse().map(({ ms, hits, typos }) => ({
    typed: hits + typos,
    mistakes: typos,
    ms,
  }));
};

// the client identifies a session by its start, which is what the unique on
// (user_id, started_at) is for. it used to save the run it was in over and over as it went and
// the upsert was what kept that to one row; a session is written once, when the run ends, and
// the same ON CONFLICT now makes a repeat submission idempotent instead of a duplicate.
//
// one transaction, because a session and the keystrokes that made it must never land apart
export const saveTypingSession = (userId: string, session: Session) => db.transaction(
  async tx => {
    const [row] = await tx
      .insert(typingSessions)
      .values({
        userId,
        keyboard: session.keyboard,
        mode: session.mode,
        textId: session.textId ?? null,
        startedAt: new Date(session.start),
        endedAt: new Date(session.end),
      })
      .onConflictDoUpdate({
        target: [typingSessions.userId, typingSessions.startedAt],
        set: { endedAt: new Date(session.end) },
      })
      .returning({ id: typingSessions.id });

    // absent meant zero in the document this replaced, and the columns say zero
    if (session.presses.length) {
      await tx
        .insert(presses)
        .values(session.presses.map(press => ({
          sessionId: row.id,
          character: press.character,
          hits: press.hits ?? 0,
          typos: press.typos ?? 0,
          totalMs: press.totalMs ?? 0,
        })))
        .onConflictDoUpdate({
          target: [presses.sessionId, presses.character],
          set: {
            hits: sql`excluded.hits`,
            typos: sql`excluded.typos`,
            totalMs: sql`excluded.total_ms`,
          },
        });
    }

    // what was hit instead of what was asked for. every count the client sends is the whole
    // count for that pair in that session, so `excluded` replaces rather than adds — the same
    // rule the presses above follow, and what makes a re-sent session land on itself
    if (session.confusions.length) {
      await tx
        .insert(pressConfusions)
        .values(session.confusions.map(confusion => ({
          sessionId: row.id,
          expected: confusion.expected,
          actual: confusion.actual,
          count: confusion.count,
        })))
        .onConflictDoUpdate({
          target: [
            pressConfusions.sessionId,
            pressConfusions.expected,
            pressConfusions.actual,
          ],
          set: { count: sql`excluded.count` },
        });
    }
  },
);
