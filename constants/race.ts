// the race mode's shared rules. here rather than under server/ because both halves need them: the
// server hands a racer their identity as they join, and the client draws it

import type { LanguageName } from './languages/types';
// with its extension, unlike anything else outside server/: node loads this file itself for the
// race sockets, and its type stripping finds no extensionless import
import { CHARS_PER_WORD } from './metrics.ts';

// the server mints a race id as random bytes, and `useQuickStart` measures the answer to
// tell an id from a refusal
export const RACE_ID_BYTES = 8;

export const RACE_ID_LENGTH = RACE_ID_BYTES * 2;

// why the server refuses a race request, as a name rather than a sentence: it knows no visitor's
// language, and the page words it under `race.refusals`. none may be RACE_ID_LENGTH long, which is
// how the quick-start answer tells one from a race id
export const RACE_REFUSALS = [
  'gone', 'signedOut', 'alreadyRacing', 'noTexts', 'unavailable', 'notTyping', 'notRunning',
  'allTyped', 'mismatch',
] as const;

export type RaceRefusal = typeof RACE_REFUSALS[number];

// the names the drawings in public/animals carry. deliberately shape-diverse, since a silhouette
// has to be namable at twenty pixels: that is why there is no second cat beside the lynx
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

export type Animal = typeof ANIMALS[number];

// every one of them is something to be rather than something to apologise for: a name is the
// first thing the rest of the field sees. these are ids: the words are
// `race.adjectives.<id>` in constants/i18n
export const ADJECTIVES = [
  'swift', 'bold', 'nimble', 'brisk', 'keen',
  'steady', 'lively', 'merry', 'plucky', 'spry',
  'deft', 'bright', 'jolly', 'eager', 'quiet',
  'calm', 'sunny', 'clever', 'gentle', 'kindly',
] as const;

export type Adjective = typeof ADJECTIVES[number];

export interface RacerIdentity {
  animal: string;
  adjective: Adjective;
}

// one racer as the ranking sees them
export interface Standing {
  // milliseconds from the starting gun, and there only once they crossed the line. the race's own
  // clock rather than each racer's, which is what makes two times in one race comparable
  time?: number;
  progress: number;
}

// whoever reached the flag is placed by when they reached it, and whoever did not is placed behind
// all of them by how far they got.
//
// one rule, because the result screen and the row a finished race is saved as have to agree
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

// what a race is typed in, and it is the mode's own answer rather than the visitor's: two visitors
// on different layouts could otherwise never be put in one room, and at this much traffic each
// would race alone while the other was on the site.
//
// it costs a visitor on another layout the trouble of switching, and the page says so
// (`LanguageNote`) rather than handing them a text their keys cannot type.
//
// a race still carries a language and `findOpen` still matches on one, so the day there are enough
// people for two rooms this is the one line that goes
export const RACE_LANGUAGE: LanguageName = 'english';

// how many lanes a waiting room shows. two rather than three because one empty lane beside you
// reads as room for somebody, and two read as nobody came. a drawing decision and nothing else: the
// room holds more than this
export const LANES = 2;

// how many people one race holds. the failure at low traffic is not a crowded race but two
// visitors who were both here and got put in separate rooms, which is what a fourth
// arrival at a cap of three does
export const CAPACITY = 5;

// how long a racer who went away is still waited for. a reload is a socket closing and another
// opening, so without it a race run alone was over the moment its only racer pressed refresh.
// the page says the number too, to a visitor who came back later than that
export const RETURN_SECONDS = 10;

const pickOne = <T>(from: readonly T[]): T => from[Math.floor(Math.random() * from.length)];

// who a racer is on the track. the name is put together by whoever reads it (`useRacerName`), since
// in russian the adjective agrees with the animal, which no string sent from here could do.
//
// drawn at random as they join, and it lasts exactly one race. an identity that followed the
// visitor would have to be seeded from the account id or the anonymous token, so a cleared cookie
// would change who you appear to be.
//
// `taken` is the animals already on this track: two racers sharing one would be two
// identical drawings in two lanes. past forty racers the whole list is offered again, since
// a duplicate beats no racer at all
export const racerIdentity = (taken: readonly string[] = []): RacerIdentity => {
  const free = ANIMALS.filter(animal => !taken.includes(animal));

  const animal: string = pickOne(free.length ? free : ANIMALS);

  return { animal, adjective: pickOne(ADJECTIVES) };
};

// worked out from the race's own clock rather than from a count of keystrokes, so it can be
// answered for every lane. that clock is the gun, so the first character took time like any other,
// and there is no `− 1` here as there is in `wpmOf`
export const wpm = (characters: number, ms: number) => (
  Math.round(characters / CHARS_PER_WORD / (ms / 60_000))
);

// for a locale that reads it so, see SPEED_UNIT
export const cpm = (characters: number, ms: number) => Math.round(characters / (ms / 60_000));
