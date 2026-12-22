import type { Finger, Hand, Key, KeyType, Row } from './types';

// every layout is the same 54 keys with different characters on them, so the board is written once
// here and a layout says only what each key types. the board on screen, the hands and the home keys
// all find their places by position, which is what keeps that true

// the finger on each key that types something, row by row from the left: p r m i for pinky, ring,
// middle and index, upper case for the left hand
const FINGERS = ['PPRMIIiimrppp', 'PRMIIiimrpppp', 'PRMIIiimrpp', 'PRMIIiimrp'];

const FINGER_NAMES: Record<string, Finger> = {
  p: 'pinky', r: 'ring', m: 'middle', i: 'index',
};

// only a letter gets a row, and only on the three rows reached from the home position
const ROWS: (Row | undefined)[] = [undefined, 'top', 'middle', 'bottom'];

// one row of a layout: what each key types, then what it types with Shift
export type LayoutRow = readonly [string, string];

const typing = ([plain, shifted]: LayoutRow, row: number): Key[] => {
  const fingers = [...FINGERS[row]];
  const characters = [...plain];
  const shiftCharacters = [...shifted];

  if (characters.length !== fingers.length || shiftCharacters.length !== fingers.length) {
    throw new Error(`a layout's row ${row} needs ${fingers.length} characters with and without Shift`);
  }

  return characters.map((key, column) => {
    const letter = /\p{L}/u.test(key);
    // the digits' keys stay numbers whatever they type unshifted: the typewriter puts its
    // punctuation there
    const type: KeyType = row === 0 && column >= 1 && column <= 10 ? 'number'
      : letter ? 'letter' : 'non-alphanumeric';
    const finger = fingers[column];

    return {
      key,
      shiftKey: shiftCharacters[column],
      type,
      ...(letter && ROWS[row] && { row: ROWS[row] }),
      finger: FINGER_NAMES[finger.toLowerCase()],
      hand: finger === finger.toUpperCase() ? 'left' : 'right',
      id: key,
    };
  });
};

// the seven keys that type nothing
const control = (key: string, finger: Finger, hand?: Hand, id = key): Key => (
  hand ? { key, finger, hand, id } : { key, finger, id }
);

export const layout = (rows: readonly [LayoutRow, LayoutRow, LayoutRow, LayoutRow]): Key[] => {
  const [numbers, top, home, bottom] = rows.map(typing);

  return [
    ...numbers, control('←', 'pinky', 'right', 'Backspace'),
    control('Tab', 'pinky', 'left'), ...top,
    control('Caps', 'pinky', 'left'), ...home, control('Enter', 'pinky', 'right'),
    control('Shift', 'pinky', 'left', 'Left Shift'), ...bottom, control('Shift', 'pinky', 'right', 'Right Shift'),
    control(' ', 'thumb', undefined, 'Space'),
  ];
};
