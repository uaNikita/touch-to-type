// the identity a racer is handed, and the two things about it that are load-bearing rather
// than cosmetic: it is the same every race for the same visitor (which is what makes being the
// Otter mean anything), and no two racers on one track can be the same animal (which is what
// keeps two lanes from carrying the same drawing).

import { describe, expect, it } from 'vitest';

import { ANIMALS, racerIdentity } from './race';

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
