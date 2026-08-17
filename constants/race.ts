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

// how many lanes a lobby nobody came to is filled to. three rather than two because two lanes
// read as a duel and the mode is a race, and rather than five because every lane past the third
// is another pacemaker to wait for and none of them is a person
export const FIELD = 3;

// what a pacemaker runs at before it has seen the visitor type. it only matters for the first
// few seconds of a race and it is deliberately unremarkable: roughly 36 wpm
export const BOT_CPM = 180;

// and what it runs at afterwards, as a multiple of the fastest human in the race. the first one
// is under 1 on purpose — a race where every pacemaker beats you is a race that teaches you
// nothing except that you are slow — and the rest are close enough above to be worth chasing.
// they are fixed once, a few seconds in, rather than tracked: a pacemaker that keeps adjusting
// is one you can neither beat nor lose to, and then the race is a decoration
export const BOT_FACTORS = [0.92, 1.06, 1.18];

// nobody types at 4 characters a minute, and nobody types at 900. a visitor who taps two keys
// and stops would otherwise calibrate the field to a crawl
const BOT_MIN_CPM = 90;
const BOT_MAX_CPM = 700;

export const botCpm = (humanCpm: number, factor: number) => Math.round(
  Math.min(Math.max(humanCpm * factor, BOT_MIN_CPM), BOT_MAX_CPM),
);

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
