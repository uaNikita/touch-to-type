// the catalogue, read-only, and the one question anybody asks of it: give me something to
// practise on. every write that used to be here went with the crud — nobody owns a text, so
// there is no ownership to scope by, and there is no caret to store either: where the caret
// sits is the browser's business for as long as the run lasts and nobody's after it.
//
// the catalogue never reaches the client. it is not browsable and not choosable, so shipping a
// few dozen rows to pick one from would be a list nobody is allowed to see — the server knows
// what has been typed and answers with one row.
//
// no http route in front of this either: app/routes/practice/next.ts is a resource route that
// calls it, the way app/routes/statistic's loader calls queries/statistic.mts.

import {
  and, eq, ne, notExists, sql,
} from 'drizzle-orm';

import db from '../database.mts';
import { texts, typingSessions } from '../schema.mts';

import type { CatalogueText } from '../../constants/texts.ts';
import type { LanguageName } from '../../constants/languages/types.ts';

// only what a run needs. `source` and `language` stay here: nothing on the page names where a
// text came from, and the language is what the caller asked by
export type PracticeText = Pick<CatalogueText, 'id' | 'content'>;

const row = {
  id: texts.id,
  content: texts.content,
};

export interface PickOptions {
  language: LanguageName;
  // the text just finished. see below for why this is passed rather than inferred
  exclude?: number | null;
  // absent for a visitor without an account: their history lives in their own browser, so
  // there is nothing here to read it out of and a text may come round again
  userId?: string;
}

// one text to practise on: in the visitor's language, not the one just finished, and — for a
// signed-in visitor — not one they have already been through.
//
// `exclude` is passed rather than left to the NOT EXISTS below, and that is the whole reason it
// exists as a parameter. the session that records a finished run is saved in the background, at
// the same moment the next text is asked for, so at that moment the run just finished may not
// be in `typing_sessions` yet — and the query would hand the same text straight back. naming it
// is what makes the two halves genuinely parallel instead of parallel-if-the-write-wins.
//
// nothing unread left means the round starts over rather than the mode running out of material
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

// whether a saved session may point at this row. the foreign key would refuse one that does not
// exist anyway, but as a 500 — and a bad id is a bad request
export const textExists = async (id: number) => {
  const [found] = await db.select({ id: texts.id }).from(texts).where(eq(texts.id, id)).limit(1);

  return Boolean(found);
};
