// the shape of constants/languages/<lang>/keyboards/*.js, in the vocabulary readme.md
// records: `key` is a physical key, `character` is a printable symbol one can type, and
// `id` is what tells two keys carrying the same one apart

// the two corpora, and the tag that links a layout to the syllables its lessons are drawn
// from. a language is not a keyboard: russian has two layouts and both type the same russian
export type LanguageName = 'english' | 'russian';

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

// the scraped corpora. syllables are keyed by length — 2, 3 and 4 — then by the syllable
// itself, and the value is how often the parser saw it. nothing reads the frequency: see
// the note in CLAUDE.md
export type Syllables = Record<string, Record<string, number>>;

export type Nouns = Record<string, number>;

export interface LanguageCorpus {
  keyboards: Keyboard[];
  nouns: Nouns;
  syllables: Syllables;
  // only english has any, and nothing reads them off here — the race socket requires
  // the json directly
  racesTexts?: string[];
}

export interface Language {
  name: LanguageName;
  nouns: Nouns;
  syllables: Syllables;
  racesTexts?: string[];
}
