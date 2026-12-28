// the catalogue, read-only. nobody owns a text and nobody chooses one, so the catalogue never
// reaches the client: the server knows what has been typed, and answers with one row.
//
// no http route in front of it either: app/routes/practice/next.ts calls this from its loader

import {
  and, eq, ne, notExists, sql,
} from 'drizzle-orm';

import db from '../database.mts';
import { texts, typingSessions } from '../schema.mts';

import type { CatalogueText } from '../../constants/texts.ts';
import type { LanguageName } from '../../constants/languages/types.ts';

// only what a run needs: nothing on the page says where a text came from
export type PracticeText = Pick<CatalogueText, 'id' | 'content'>;

const row = {
  id: texts.id,
  content: texts.content,
};

export interface PickOptions {
  language: LanguageName;
  // the text just finished, see `pickText`
  exclude?: number | null;
  // absent for a visitor without an account: nothing here knows what they have typed, so a text may
  // come round again
  userId?: string;
}

// one text in the visitor's language, not the one just finished, and for a signed-in visitor not
// one they have already been through. with nothing unread left the round starts over.
//
// `exclude` is passed rather than left to the NOT EXISTS below: the finished run is saved in the
// background, at the same moment the next text is asked for, so its row may not be there yet
export const pickText = async (
  { language, exclude, userId }: PickOptions,
): Promise<PracticeText | undefined> => {
  const notJustFinished = typeof exclude === 'number' ? ne(texts.id, exclude) : undefined;

  const alreadyTyped = userId
    ? notExists(
      db
        .select({ one: sql`1` })
        .from(typingSessions)
        .where(and(
          eq(typingSessions.userId, userId),
          eq(typingSessions.textId, texts.id),
        )),
    )
    : undefined;

  const pick = (unread: boolean) => db
    .select(row)
    .from(texts)
    .where(and(
      eq(texts.language, language),
      notJustFinished,
      unread ? alreadyTyped : undefined,
    ))
    .orderBy(sql`random()`)
    .limit(1);

  const [unread] = await pick(true);

  if (unread) {
    return unread;
  }

  const [any] = await pick(false);

  return any;
};

// the foreign key would refuse a bad id anyway, but as a 500 rather than a bad request
export const textExists = async (id: number) => {
  const [found] = await db.select({ id: texts.id }).from(texts).where(eq(texts.id, id)).limit(1);

  return Boolean(found);
};
