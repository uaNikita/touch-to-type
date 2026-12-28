// Practice's catalogue vocabulary, which Race draws its text from too.
//
// deliberately dependency-free: node loads server/schema.mts itself, and reaches this from source

import type { LanguageName } from './languages/types';

export const TEXT_SOURCES = ['quotes', 'motivational', 'facts'] as const;

export type TextSource = typeof TEXT_SOURCES[number];

// one catalogue row. server/queries/texts.mts declares its select against this, so the row the
// database answers with and the row a component reads are the same type
export interface CatalogueText {
  id: number;
  content: string;
  source: TextSource;
  language: LanguageName;
}

// long enough to be a real run at the keyboard, short enough to finish in one sitting, which is
// what makes "save on completion" a sane rule. the same bounds are a check constraint on the column
export const TEXT_MIN_LENGTH = 100;
export const TEXT_MAX_LENGTH = 200;
