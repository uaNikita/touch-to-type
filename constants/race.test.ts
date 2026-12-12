// the identity a racer is handed, and the one thing about it that is load-bearing rather than
// cosmetic: no two racers on one track can be the same animal, which is what keeps two lanes
// from carrying the same drawing. the draw itself is random and lasts one race. plus the
// ranking, which is what the screen after the flag is drawn from and what a saved result will
// have to agree with.

import { describe, expect, it } from 'vitest';

import animals from './animals.json';
import { i18nFor, resources } from './i18n';
import {
  ADJECTIVES, ANIMALS, racerIdentity, rank,
} from './race';

describe('racerIdentity', () => {
  // a name is two ids, and each reader puts it together from the message file — so a word missing
  // there is a lane whose name reads as its key
  it('draws both words of a name from what the message file can say', () => {
    const { animal, adjective } = racerIdentity();
    const { race } = resources.en.translation;

    expect(Object.keys(race.adjectives)).toEqual([...ADJECTIVES]);
    expect(Object.keys(race.animals)).toEqual([...ANIMALS]);
    expect(ADJECTIVES).toContain(adjective);
    expect(ANIMALS).toContain(animal);
  });

  it('draws from the whole list rather than favouring one animal', () => {
    const seen = new Set(
      Array.from({ length: 400 }, () => racerIdentity().animal),
    );

    // four hundred draws over forty animals miss one only about once in a hundred thousand
    // runs, and this is a test that runs on every push — what is worth holding is that the
    // draw is spread rather than piling onto one or two
    expect(seen.size).toBeGreaterThan(ANIMALS.length / 2);
  });

  it('never draws an animal already on the track', () => {
    // every animal but the last one is taken, so there is exactly one honest answer
    const free = ANIMALS[ANIMALS.length - 1];
    const taken = ANIMALS.slice(0, -1);

    expect(racerIdentity(taken).animal).toBe(free);
  });

  it('still answers when every animal is taken', () => {
    const { animal } = racerIdentity(ANIMALS);

    expect(ANIMALS).toContain(animal);
  });
});

// the drawings and the names are two halves of one contract, and nothing else holds them
// together: a name with no drawing is an empty lane, which no build and no typecheck can see.
// `components/Animal` takes a string on purpose — a name off a socket is not proof — so this is
// where the forty we do ship are checked
describe('animals.json', () => {
  it('has a drawing for every animal a racer can be', () => {
    const drawn = new Set(Object.keys(animals));

    expect(ANIMALS.filter(animal => !drawn.has(animal))).toEqual([]);
  });

  it('draws something in each of them', () => {
    const empty = Object.entries(animals)
      .filter(([, { shapes }]) => !shapes.length)
      .map(([name]) => name);

    expect(empty).toEqual([]);
  });
});

describe('rank', () => {
  const named = (racers: { name: string; time?: number; progress: number }[]) => (
    rank(racers).map(({ name }) => name)
  );

  it('orders finishers by the clock', () => {
    expect(named([
      { name: 'later', time: 40000, progress: 1 },
      { name: 'sooner', time: 30000, progress: 1 },
    ])).toEqual(['sooner', 'later']);
  });

  it('puts everyone who finished ahead of everyone who did not', () => {
    expect(named([
      { name: 'nearly there', progress: 0.98 },
      { name: 'slowest finisher', time: 90000, progress: 1 },
    ])).toEqual(['slowest finisher', 'nearly there']);
  });

  it('orders the rest by how far they got', () => {
    expect(named([
      { name: 'a tenth', progress: 0.1 },
      { name: 'nine tenths', progress: 0.9 },
    ])).toEqual(['nine tenths', 'a tenth']);
  });

  it('leaves the array it was handed alone', () => {
    const racers = [
      { name: 'later', time: 40000, progress: 1 },
      { name: 'sooner', time: 30000, progress: 1 },
    ];

    rank(racers);

    // the lanes are drawn in join order and the result screen in finish order, off the same
    // array — so ranking may not be the thing that reorders the track
    expect(racers[0].name).toBe('later');
  });
});

// a place is spelled by the message file's ordinal forms, which english picks by Intl's rules
describe('a place', () => {
  const place = (count: number) => i18nFor('en').t('race.place', { count, ordinal: true });

  it('is spelled 1st, 2nd, 3rd, 4th', () => {
    expect([1, 2, 3, 4].map(place)).toEqual(['1st', '2nd', '3rd', '4th']);
  });

  it('does not read the teens off their last digit', () => {
    expect([11, 12, 13, 21].map(place)).toEqual(['11th', '12th', '13th', '21st']);
  });
});
