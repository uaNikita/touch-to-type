// the identity a racer is handed, and the two things about it that are load-bearing rather
// than cosmetic: it is the same every race for the same visitor (which is what makes being the
// Otter mean anything), and no two racers on one track can be the same animal (which is what
// keeps two lanes from carrying the same drawing). plus the ranking, which is what the screen
// after the flag is drawn from and what a saved result will have to agree with.

import { describe, expect, it } from 'vitest';

import animals from './animals.json';
import {
  ANIMALS, BOT_FACTORS, botCpm, ordinal, racerIdentity, rank,
} from './race';

describe('racerIdentity', () => {
  it('gives the same animal to the same seed', () => {
    expect(racerIdentity('user_123')).toEqual(racerIdentity('user_123'));
  });

  it('names the animal it picked', () => {
    const { animal, name } = racerIdentity('user_123');

    expect(name.toLowerCase().endsWith(animal)).toBe(true);
  });

  it('spreads seeds over the list rather than favouring one animal', () => {
    const seen = new Set(
      Array.from({ length: 400 }, (_, i) => racerIdentity(`visitor-${i}`).animal),
    );

    // not all forty, since a hash over four hundred seeds is allowed to miss a few — what is
    // being held here is that the pick is spread rather than piling onto one or two
    expect(seen.size).toBeGreaterThan(ANIMALS.length / 2);
  });

  it('avoids an animal already on the track', () => {
    const { animal } = racerIdentity('user_123');

    expect(racerIdentity('user_123', [animal]).animal).not.toBe(animal);
  });

  it('still answers when every animal is taken', () => {
    const { animal } = racerIdentity('user_123', ANIMALS);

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

describe('botCpm', () => {
  it('sets a pacemaker to a multiple of the pace it was shown', () => {
    expect(botCpm(300, 1.06)).toBe(318);
  });

  it('puts the first pacemaker under the visitor', () => {
    const [first] = BOT_FACTORS;

    // the one thing about the field that is not decoration: a race where every pacemaker beats
    // you is a race that teaches you nothing except that you are slow
    expect(first).toBeLessThan(1);
    expect(botCpm(300, first)).toBeLessThan(300);
  });

  it('refuses a pace nobody types at', () => {
    // two keys and a stop would otherwise calibrate the whole field to a crawl, and a paste
    // to something nobody could follow
    expect(botCpm(4, 1)).toBeGreaterThan(50);
    expect(botCpm(9000, 1)).toBeLessThan(1000);
  });
});

describe('ordinal', () => {
  it('spells a place', () => {
    expect([1, 2, 3, 4].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th']);
  });

  it('does not read the teens off their last digit', () => {
    expect([11, 12, 13, 21].map(ordinal)).toEqual(['11th', '12th', '13th', '21st']);
  });
});
