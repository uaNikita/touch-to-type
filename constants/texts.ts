// the text mode's catalogue vocabulary. a text is not the visitor's own any more — it is
// content the app ships, so where it came from is a property of the row and something the
// list can group by.
//
// plain esm and deliberately dependency-free: server/schema.mts reaches this from source,
// and node loads that file itself.

import type { LanguageName } from './languages/types';

export const TEXT_SOURCES = ['quotes', 'motivational', 'random-words'] as const;

export type TextSource = typeof TEXT_SOURCES[number];

// one catalogue row, as everything downstream of the loader sees it. server/queries/texts.mts
// declares its select against this rather than inferring a shape of its own, so the row the
// database answers with and the row a component reads are the same type by construction
export interface CatalogueText {
  id: number;
  content: string;
  source: TextSource;
  language: LanguageName;
}

// the length the mode is built around: long enough to be a real run at the keyboard, short
// enough to finish in one sitting — which is what makes "save on completion" a sane rule.
// the same bounds are a check constraint on the column, so a text outside them cannot be
// inserted at all
export const TEXT_MIN_LENGTH = 100;
export const TEXT_MAX_LENGTH = 200;
