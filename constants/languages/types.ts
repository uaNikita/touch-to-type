// the shape of a keyboard as board.ts builds it, in the vocabulary readme.md records:
// `key` is a physical key, `character` is a printable symbol, and `id` tells two keys
// carrying the same one apart

// a language is not a keyboard: russian has three layouts, and all of them type the same russian. a
// list rather than a bare union, because the seed walks the names at run time
export const LANGUAGE_NAMES = ['english', 'russian', 'german'] as const;

export type LanguageName = typeof LANGUAGE_NAMES[number];

// a list for the same reason: `user.keyboard` arrives from a request body and from a cookie, and
// both have to be checked against something. `Keyboard.name` below is typed from this, so a layout
// missing here is a compile error.
//
// `english` is QWERTY and `russian` is ЙЦУКЕН as Windows has it: stored values, from before either
// language had a second layout. every layout but the typewriter one and `german` is generated from
// the system's own, as unicode's CLDR records it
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

// the three rows a touch typist reaches from the home position, not the rows of the board: the
// number row and the outermost keys have none
export type Row = 'top' | 'middle' | 'bottom';

export interface Key {
  key: string;
  id: string;
  finger: Finger;
  // every key but Space, which either thumb reaches
  hand?: Hand;
  // absent on the seven keys that type nothing: Backspace, Tab, Caps, Enter, both Shifts and Space
  shiftKey?: string;
  type?: KeyType;
  row?: Row;
}

interface Keyboard {
  name: KeyboardName;
  keys: Key[];
}

// what constants/languages/index adds to each layout
export interface TaggedKeyboard extends Keyboard {
  language: LanguageName;
}

export interface LanguageCorpus {
  keyboards: Keyboard[];
  // a language with no list has nothing to build a lesson from
  learnWords?: string[];
  // an apostrophe or a hyphen, which the list above leaves out
  learnMarkedWords?: string[];
  // connected prose for the lessons near the end of the course, and what its exam is typed from
  learnPassages?: string[];
  learnExams?: string[];
  // the joins the language leans on hardest, counted over running text. a language without a count
  // falls back on the runs its word list carries most often (utils/generateLearnLesson.ts)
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
