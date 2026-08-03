// the text mode's crud. mongo kept the texts as an array on the user document, which gave
// two things for free that a table has to be explicit about:
//
//   - **ownership.** every read and write here carries `user_id`. reaching into your own
//     document could not touch someone else's text; a bare `where id = $1` can.
//   - the id. the client used to pick it (`body.id` straight into the array) — the column
//     generates it now, so addText answers with the row and the caller passes the id back.
//
// in exchange, the two edits that were read-modify-write in the controller are single
// statements here, so two saves racing can no longer lose one another's characters.
//
// nothing calls this yet: it lands before the controllers that will.

import { and, asc, eq, sql } from 'drizzle-orm';

import db from '../database.mts';
import { texts, userSettings } from '../schema.mts';

import type { TextEntity } from '../../constants/defaultState.ts';

const owned = (userId: string, id: number) => and(eq(texts.id, id), eq(texts.userId, userId));

// the whole text, as the client's TextEntity — `last` is the remainder after the caret, which
// is the name the store has always used
const entity = {
  id: texts.id,
  typed: texts.typed,
  last: texts.last,
};

export const listTexts = (userId: string): Promise<TextEntity[]> => db
  .select(entity)
  .from(texts)
  .where(eq(texts.userId, userId))
  .orderBy(asc(texts.id));

export const selectText = async (userId: string, id: number) => {
  // scoped to the owner, so selecting a text that is not yours changes nothing rather than
  // pointing your settings at it
  const [row] = await db.select({ id: texts.id }).from(texts).where(owned(userId, id));

  if (!row) {
    return false;
  }

  await db
    .update(userSettings)
    .set({ textSelectedId: id })
    .where(eq(userSettings.userId, userId));

  return true;
};

export const addText = async (userId: string, text: string, select?: boolean) => {
  const [row] = await db
    .insert(texts)
    .values({ userId, last: text })
    .returning(entity);

  if (select) {
    await db
      .update(userSettings)
      .set({ textSelectedId: row.id })
      .where(eq(userSettings.userId, userId));
  }

  return row;
};

export const deleteText = async (userId: string, id: number) => {
  // text_selected_id is ON DELETE SET NULL, so the selection cleans itself up — which the
  // array could not express, and which is why a deleted text used to leave a dangling
  // selectedId behind
  const removed = await db.delete(texts).where(owned(userId, id)).returning({ id: texts.id });

  return removed.length > 0;
};

// `last = typed || last, typed = ''` — the whole text back to the start
export const refreshText = async (userId: string, id: number) => {
  const updated = await db
    .update(texts)
    .set({ last: sql`${texts.typed} || ${texts.last}`, typed: '' })
    .where(owned(userId, id))
    .returning({ id: texts.id });

  return updated.length > 0;
};

export const changeText = async (
  userId: string,
  id: number,
  text: string,
  select?: boolean,
) => {
  const updated = await db
    .update(texts)
    .set({ last: text, typed: '' })
    .where(owned(userId, id))
    .returning({ id: texts.id });

  if (!updated.length) {
    return false;
  }

  if (select) {
    await db
      .update(userSettings)
      .set({ textSelectedId: id })
      .where(eq(userSettings.userId, userId));
  }

  return true;
};

// moves the caret to `typed`, splitting the joined text there. substr is 1-indexed where
// String.slice is 0-indexed, hence the +1 on the tail — and doing it in one statement is
// what removes the read-then-write the controller used to do.
//
// one boundary to know about: postgres counts *characters* here and String.slice counts utf-16
// code units. they agree for everything this app types — latin and cyrillic are one unit each —
// and diverge on astral characters, where javascript counts a surrogate pair as two. a text
// pasted with an emoji in it would drift the caret by one per emoji behind it. worth fixing
// only by deciding what the client means by a position, so it is written down rather than
// papered over
export const typeText = async (userId: string, id: number, typed: number) => {
  const joined = sql`${texts.typed} || ${texts.last}`;

  const updated = await db
    .update(texts)
    .set({
      typed: sql`substr(${joined}, 1, ${typed})`,
      last: sql`substr(${joined}, ${typed + 1})`,
    })
    .where(owned(userId, id))
    .returning({ id: texts.id });

  return updated.length > 0;
};
