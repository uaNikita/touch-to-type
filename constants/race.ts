// the race mode's shared rules, the way constants/learn.ts is the learn mode's. it is here
// rather than under server/ because both halves need it and neither may own it: the server
// hands a racer their identity as they join, and the client draws it — and because it is pure,
// it is the part of the mode a test can actually hold.

import type { LanguageName } from './languages/types';
// with its extension, unlike anything else outside server/: node loads this file itself for the
// race sockets, and node's type stripping finds no extensionless import
import { CHARS_PER_WORD } from './metrics.ts';

// how long a race id is. the server mints it as random bytes and `useQuickStart` measures the
// answer to tell an id from a refusal, so the number is written down here rather than as a 16
// in each of them
export const RACE_ID_BYTES = 8;

export const RACE_ID_LENGTH = RACE_ID_BYTES * 2;

// what the server answers a race request it will not grant with — a name rather than a sentence,
// because the server knows no visitor's language: the page words it under `race.refusals`. none
// is RACE_ID_LENGTH long, which is how the quick-start answer tells one from a race id
export const RACE_REFUSALS = [
  'gone', 'signedOut', 'alreadyRacing', 'noTexts', 'unavailable', 'notTyping', 'notRunning',
  'allTyped', 'mismatch',
] as const;

export type RaceRefusal = typeof RACE_REFUSALS[number];

// the forty animals a racer can be, and the same names the drawings in public/animals carry: a
// racer's name says which animal they are, so the picture and the name are one thing rather than
// two that can disagree. the list is deliberately shape-diverse — a silhouette has to be namable
// at twenty pixels, which is why there is no second cat beside the lynx.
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

// what goes in front of the animal. every one of them is something to be rather than something
// to apologise for: a name is the first thing the rest of the field sees, and this mode does
// not get to label anybody by how fast they turned out to be. these are ids: the words are
// `race.adjectives.<id>` in constants/i18n, since everybody on the track reads them in their own
// language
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

// what a race is typed in, and it is the mode's own answer rather than the visitor's. it used
// to follow whichever keyboard they had chosen, which reads as respect and is the opposite at
// this much traffic: two visitors on different layouts can never be put in one room, so each of
// them raced alone while the other was on the site. one language is what makes a race a race.
//
// english because it is the language the catalogue is fullest in and the one the learn mode
// already only speaks. it costs a visitor on another layout the trouble of switching, and the
// mode says so on screen rather than handing them a text their keys cannot type — see
// `LanguageNote` in the route module and the Race section of /help.
//
// the plumbing around it stays general on purpose: a race still carries a language and
// `findOpen` still matches on one, so the day there are enough people for two rooms this is the
// one line that goes
export const RACE_LANGUAGE: LanguageName = 'english';

// how many lanes a waiting room shows. two rather than three because one empty lane beside you
// reads as room for somebody and two read as nobody came — and the table grows from there as
// people arrive. it is a drawing decision and nothing else: the room holds more than this
export const LANES = 2;

// and how many people one race holds. five rather than three because the failure mode at low
// traffic is not a crowded race — it is two visitors who were both here and got put in separate
// rooms, which is exactly what a fourth arrival at a cap of three does
export const CAPACITY = 5;

// how long a racer who went away is still waited for. a reload is a socket closing and another
// opening, so without it a race run alone was over the moment its only racer pressed refresh.
// the page says the number too, to a visitor who came back later than that
export const RETURN_SECONDS = 10;

const pickOne = <T>(from: readonly T[]): T => from[Math.floor(Math.random() * from.length)];

// who a racer is on the track: their animal, and the adjective their name is made of. the name
// itself is put together by whoever reads it (`useRacerName`), in their own language — in
// russian the adjective agrees with the animal, which no string sent from here could do.
//
// drawn at random as they join, and it lasts exactly one race. an identity that followed the
// visitor between races is a different feature and the wrong one for this mode: it would have
// to be seeded from the account id or the anonymous cookie token, which then decides the
// drawing everybody else is looking at — so a cleared cookie changes who you appear to be, and
// two people in the same seat of two rooms are the same animal for no reason anybody can see.
// a fresh draw says what is true: this is a race, and you are one of the lanes in it.
//
// `taken` is the animals already on this track, and the draw is from what is left of the list.
// two racers sharing one would be two identical drawings in two lanes, which is the one thing a
// racer may not share. past forty racers there is nothing left to draw from and the whole list
// is offered again — a duplicate beats no racer at all.
export const racerIdentity = (taken: readonly string[] = []): RacerIdentity => {
  const free = ANIMALS.filter(animal => !taken.includes(animal));

  const animal: string = pickOne(free.length ? free : ANIMALS);

  return { animal, adjective: pickOne(ADJECTIVES) };
};

// words per minute, five characters to a word — the unit Learn, Practice and /statistic read out
// too, so nobody's number changes units between modes or at the flag. it is worked out from the
// race's own clock rather than from a count of keystrokes, which is what makes it answerable for
// every lane and not only for this one — and since that clock is the gun, the first character
// took time like any other, so there is no `− 1` here the way there is in `wpmOf`
export const wpm = (characters: number, ms: number) => (
  Math.round(characters / CHARS_PER_WORD / (ms / 60_000))
);

// the same speed in characters a minute, for a locale that reads it so — see SPEED_UNIT
export const cpm = (characters: number, ms: number) => Math.round(characters / (ms / 60_000));
