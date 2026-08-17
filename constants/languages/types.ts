// the shape of constants/languages/<lang>/keyboards/*.ts, in the vocabulary readme.md
// records: `key` is a physical key, `character` is a printable symbol one can type, and
// `id` is what tells two keys carrying the same one apart

// the two corpora, and the tag that links a layout to the syllables its lessons are drawn
// from. a language is not a keyboard: russian has two layouts and both type the same russian.
//
// a list rather than a bare union, because the names are needed at runtime too — the race
// socket is handed one by a client and has to check it, and a check against a second copy of
// the union is a check that can disagree with it
export const LANGUAGE_NAMES = ['english', 'russian'] as const;

export type LanguageName = typeof LANGUAGE_NAMES[number];

export const isLanguageName = (value: string): value is LanguageName => (
  (LANGUAGE_NAMES as readonly string[]).includes(value)
);

export type Finger = 'index' | 'middle' | 'ring' | 'pinky' | 'thumb';

export type Hand = 'left' | 'right';

export type KeyType = 'letter' | 'number' | 'non-alphanumeric';

// the three rows a touch typist reaches from the home position, not the rows of the
// board: the number row and the outermost keys carry no `row` at all
export type Row = 'top' | 'middle' | 'bottom';

export interface Key {
  key: string;
  id: string;
  finger: Finger;
  // every key but Space, which either thumb reaches
  hand?: Hand;
  // the seven keys that type nothing — Backspace, Tab, Caps, Enter, both Shifts and
  // Space — have neither a shifted character nor a type
  shiftKey?: string;
  type?: KeyType;
  row?: Row;
}

export interface Keyboard {
  name: string;
  keys: Key[];
}

// what constants/languages/index adds to each layout as it aggregates them
export interface TaggedKeyboard extends Keyboard {
  language: LanguageName;
}

// the scraped noun corpus, keyed by the noun and holding how often the parser saw it.
// nothing reads the frequency — the practice catalogue's word drills are seeded from the keys
// alone, and the flying-words game that drew from it the same way is gone.
//
// `syllables.json` sits beside it on disk and utils/parser.mts still writes it, but nothing
// imports it any more: the syllable mode is what read it, and the learn mode types real words
export type Nouns = Record<string, number>;

export interface LanguageCorpus {
  keyboards: Keyboard[];
  nouns: Nouns;
  // the learn mode's vocabulary. only english ships one, which is what makes that mode
  // english-only for now: a language with no list has nothing to build a lesson from
  learnWords?: string[];
}

export interface Language {
  name: LanguageName;
  nouns: Nouns;
  learnWords?: string[];
}
