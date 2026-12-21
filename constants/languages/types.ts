// the shape of constants/languages/<lang>/keyboards/*.ts, in the vocabulary readme.md
// records: `key` is a physical key, `character` is a printable symbol one can type, and
// `id` is what tells two keys carrying the same one apart

// the languages the app knows, and the tag that links a layout to the word list its lessons
// are drawn from. a language is not a keyboard: russian has three layouts and all of them
// type the same russian.
//
// a list rather than a bare union, because the names are needed at runtime too: the seed walks
// them to build the catalogue in each of them.
//
// there was an `isLanguageName` guard here as well, for the race socket, which was handed a
// language by a client and had to check it. a race picks its own language now — see
// `RACE_LANGUAGE` — and the guard went with the argument rather than being left for a caller
// that might turn up
export const LANGUAGE_NAMES = ['english', 'russian', 'german'] as const;

export type LanguageName = typeof LANGUAGE_NAMES[number];

// the layouts, for the same reason the languages above are a list: `user.keyboard` is a stored
// preference that arrives from a request body and from a cookie, and both have to be checked
// against something. `Keyboard.name` below is typed from this, so a layout the corpora ship and
// this list does not know about is a compile error rather than a value nothing will resolve.
//
// `english` is QWERTY and `russian` is ЙЦУКЕН as Windows has it: the names are stored values and
// were written before either language had a second layout. every layout but the typewriter one and
// `german` (QWERTZ, written out by hand from the windows layout) is generated from the system's
// own, as unicode's CLDR records it — all of them onto the same 54 keys, which is what lets the
// board on screen, the hands and the home keys find their places by position
export const KEYBOARD_NAMES = [
  'english', 'dvorak', 'colemak', 'russian', 'russianMac', 'russianTypewriter', 'german',
] as const;

export type KeyboardName = typeof KEYBOARD_NAMES[number];

export const isKeyboardName = (value: unknown): value is KeyboardName => (
  typeof value === 'string' && (KEYBOARD_NAMES as readonly string[]).includes(value)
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
  name: KeyboardName;
  keys: Key[];
}

// what constants/languages/index adds to each layout as it aggregates them
export interface TaggedKeyboard extends Keyboard {
  language: LanguageName;
}

export interface LanguageCorpus {
  keyboards: Keyboard[];
  // the learn mode's vocabulary, and what its course needs besides a letter order
  // (constants/learn.ts): a language with no list has nothing to build a lesson from
  learnWords?: string[];
  // words with a mark inside them, an apostrophe or a hyphen, which the list above leaves out
  learnMarkedWords?: string[];
  // connected prose for the lessons near the end of the course, and what its exam is typed from.
  // a language without an exam has a course that never ends
  learnPassages?: string[];
  learnExams?: string[];
  // the joins between letters the language leans on hardest, counted over running text, which
  // the learn mode's combination lessons are drawn from. a language without a count falls back
  // on the runs its word list carries most often (utils/generateLearnLesson.ts)
  learnCombinations?: string[];
}

export interface Language {
  name: LanguageName;
  learnWords?: string[];
  learnMarkedWords?: string[];
  learnPassages?: string[];
  learnExams?: string[];
  learnCombinations?: string[];
}
