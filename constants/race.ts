// the race mode's shared rules, the way constants/learn.ts is the learn mode's. it is here
// rather than under server/ because both halves need it and neither may own it: the server
// hands a racer their identity as they join, and the client draws it — and because it is pure,
// it is the part of the mode a test can actually hold.

// how long a race id is. the server mints it as random bytes, the race route checks the length
// before it will render anything, and the start page tells an id apart from a refusal by it —
// three places, and the reason this is a constant rather than a 16 written down in each of them.
export const RACE_ID_BYTES = 8;

export const RACE_ID_LENGTH = RACE_ID_BYTES * 2;

// the forty animals a racer can be, and the same names the drawings in public/images/animals/
// carry: a racer's name says which animal they are, so the picture and the name are one thing
// rather than two that can disagree. the list is deliberately shape-diverse — a silhouette has
// to be namable at twenty pixels, which is why there is no second cat beside the lynx.
export const ANIMALS = [
  'otter', 'pelican', 'badger', 'heron', 'fox',
  'hare', 'lynx', 'marten', 'ibex', 'tapir',
  'okapi', 'gazelle', 'jerboa', 'gecko', 'axolotl',
  'toucan', 'hoopoe', 'kestrel', 'magpie', 'puffin',
  'narwhal', 'seahorse', 'pangolin', 'armadillo', 'capybara',
  'wombat', 'quokka', 'lemur', 'sloth', 'anteater',
  'hedgehog', 'bison', 'moose', 'camel', 'llama',
  'wolf', 'raven', 'flamingo', 'peacock', 'walrus',
] as const;

// what goes in front of the animal. every one of them is something to be rather than something
// to apologise for: a name is the first thing the rest of the field sees, and this mode does
// not get to label anybody by how fast they turned out to be.
export const ADJECTIVES = [
  'Swift', 'Bold', 'Nimble', 'Brisk', 'Keen',
  'Steady', 'Lively', 'Merry', 'Plucky', 'Spry',
  'Deft', 'Bright', 'Jolly', 'Eager', 'Quiet',
  'Calm', 'Sunny', 'Clever', 'Gentle', 'Kindly',
] as const;

export interface RacerIdentity {
  animal: string;
  name: string;
}

// one racer as the ranking sees them, and nothing else about them
export interface Standing {
  // milliseconds from the starting gun, and there only once they crossed the line. it is the
  // race's own clock rather than each racer's: they are handed the same text at the same
  // moment, which is the whole of what makes two times in one race comparable
  time?: number;
  progress: number;
}

// how a race is ranked. whoever reached the flag is placed by when they reached it, and whoever
// did not is placed behind all of them by how far they got — nine tenths of the text is ahead of
// one tenth, and neither is ahead of anybody who finished.
//
// a rule rather than a sort written at the call site, because two places have to agree about it:
// the client draws the result screen from it, and the row a finished race will be saved as has
// to say the same thing the visitor was shown.
export const rank = <T extends Standing>(racers: readonly T[]): T[] => (
  [...racers].sort((a, b) => {
    if (a.time !== undefined && b.time !== undefined) {
      return a.time - b.time;
    }

    if (a.time !== undefined || b.time !== undefined) {
      return a.time === undefined ? 1 : -1;
    }

    return b.progress - a.progress;
  })
);

// how many lanes a waiting room shows. two rather than three because one empty lane beside you
// reads as room for somebody and two read as nobody came — and the table grows from there as
// people arrive. it is a drawing decision and nothing else: the room holds more than this
export const LANES = 2;

// and how many people one race holds. five rather than three because the failure mode at low
// traffic is not a crowded race — it is two visitors who were both here and got put in separate
// rooms, which is exactly what a fourth arrival at a cap of three does
export const CAPACITY = 5;

const SUFFIXES: Record<number, string> = { 1: 'st', 2: 'nd', 3: 'rd' };

// 1st, 2nd, 3rd, 4th — and 11th through 13th, which the last digit alone gets wrong
export const ordinal = (place: number) => {
  const teen = place % 100;

  return `${place}${teen > 10 && teen < 14 ? 'th' : SUFFIXES[place % 10] || 'th'}`;
};

// FNV-1a, and a hand-rolled hash rather than node's crypto because this module is isomorphic.
// what it has to be is stable — the same visitor is the same animal every race, which is the
// whole of what an identity is here — and it does not have to be unguessable: nothing is
// authenticated by it.
const hash = (seed: string) => {
  let h = 0x811c9dc5;

  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }

  return h >>> 0;
};

// who a racer is on the track: their animal, and the name that carries it.
//
// seeded from whatever identifies them for as long as they last — an account id, or the
// anonymous cookie token — so a visitor is the Otter today and the Otter next week, and being
// signed in is what makes that outlive a cleared cookie.
//
// `taken` is the animals already on this track. two racers sharing one would be two identical
// drawings in two lanes, which is the one thing a racer may not share, so the pick walks
// forward from the seeded one until it finds a free animal. past forty racers every animal is
// taken and the seeded one is handed out twice — a duplicate beats no racer at all.
export const racerIdentity = (seed: string, taken: readonly string[] = []): RacerIdentity => {
  const h = hash(seed);
  const from = h % ANIMALS.length;

  let animal: string = ANIMALS[from];

  for (let i = 0; i < ANIMALS.length; i += 1) {
    const candidate = ANIMALS[(from + i) % ANIMALS.length];

    if (!taken.includes(candidate)) {
      animal = candidate;

      break;
    }
  }

  // a second slice of the same hash, so the adjective follows the visitor as the animal does
  const adjective = ADJECTIVES[(h >>> 8) % ADJECTIVES.length];

  return {
    animal,
    name: `${adjective} ${animal[0].toUpperCase()}${animal.slice(1)}`,
  };
};

// mm:ss.d — a race is over in well under a minute, so the tenth of a second is the digit that
// decides two racers finishing together, and the minutes column is there for the ones that
// don't. /race/laps rounds to whole seconds instead, and says beside itself why
export const raceClock = (ms: number) => {
  const seconds = ms / 1000;

  return `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, '0')}`;
};

// characters per minute — the unit the whole mode reads out, so nobody's number changes units
// at the flag. it is worked out from the race's own clock rather than from a count of
// keystrokes, which is what makes it answerable for every lane and not only for this one
export const cpm = (characters: number, ms: number) => Math.round((characters * 60000) / ms);
