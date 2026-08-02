// the shape of constants/languages/<lang>/keyboards/*.js, in the vocabulary readme.md
// records: `key` is a physical key, `character` is a printable symbol one can type, and
// `id` is what tells two keys carrying the same one apart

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
