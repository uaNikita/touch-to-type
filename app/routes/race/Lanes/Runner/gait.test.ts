// when a racer's animal tires, recovers and stands still. all of it is timing, and the way it
// goes wrong is a drawing that flips back and forth — which no still screenshot shows.

import { describe, expect, it } from 'vitest';

import { nextGait, paceOf, startGait } from './gait';

import type { Gait } from './gait';

const TICK = 500;
const LENGTH = 150;

// a racer at so many characters a second for so many seconds, told in whole characters the way
// a lane is. it answers with the gait after every tick
const run = (stretches: [perSecond: number, seconds: number][]) => {
  const seen: Gait[] = [startGait(0, 0)];
  let at = 0;
  let typed = 0;

  stretches.forEach(([perSecond, seconds]) => {
    for (let tick = 0; tick < seconds * 1000 / TICK; tick += 1) {
      at += TICK;
      typed += perSecond * TICK / 1000;
      seen.push(nextGait(seen[seen.length - 1], at, Math.floor(typed) / LENGTH));
    }
  });

  return seen;
};

const last = (seen: Gait[]) => seen[seen.length - 1];

// how many times the drawing changed between running and tired
const turns = (seen: Gait[]) => (
  seen.filter((gait, index) => index > 0 && gait.tired !== seen[index - 1].tired).length
);

describe('a gait', () => {
  it('stays a run at a steady speed, however slow', () => {
    [1, 2, 3.3, 5, 9].forEach(perSecond => {
      expect(turns(run([[perSecond, 40]])), `${perSecond} a second`).toBe(0);
    });
  });

  it('lets a short pause pass', () => {
    expect(turns(run([[4, 10], [0, 2], [4, 10]]))).toBe(0);
  });

  it('tires when the speed drops and stays down', () => {
    const seen = run([[5, 12], [1.5, 7]]);

    expect(last(seen).tired).toBe(true);
    expect(turns(seen)).toBe(1);
  });

  it('tires within three seconds of a stop, and within four of half the speed', () => {
    expect(last(run([[5, 12], [0, 3]])).tired).toBe(true);
    expect(last(run([[5, 12], [2.5, 4]])).tired).toBe(true);
  });

  it('runs again once the speed is back, and turns only the twice', () => {
    const seen = run([[5, 12], [0, 6], [5, 8]]);

    expect(last(seen).tired).toBe(false);
    expect(turns(seen)).toBe(2);
  });

  // 70% of the average is between the two lines, so it changes nothing from either side
  it('keeps the state it is in between the two lines', () => {
    expect(turns(run([[5, 20], [3.5, 5]]))).toBe(0);
    expect(turns(run([[5, 20], [0, 6], [2.8, 4]]))).toBe(1);
  });

  it('tires a racer who never started, and not one who is slow off the line', () => {
    expect(last(run([[0, 5]])).tired).toBe(true);
    expect(turns(run([[0, 3], [4, 10]]))).toBe(0);
  });

  it('stands only once the lane has stopped', () => {
    expect(last(run([[1, 10]])).standing).toBe(false);
    expect(last(run([[4, 10], [0, 1]])).standing).toBe(false);
    expect(last(run([[4, 10], [0, 3]])).standing).toBe(true);
  });

  // a background tab fires its timers late, so the whole trail can be older than the window
  it('reads a speed across a gap in the ticks', () => {
    const late = nextGait(last(run([[5, 10]])), 20_000, 100 / LENGTH);

    expect(late.speed * LENGTH * 1000).toBeCloseTo(5);
    expect(late.tired).toBe(false);
  });
});

describe('a pace', () => {
  it('is one at sixty words a minute and never under a half', () => {
    expect(paceOf(5 / LENGTH / 1000, LENGTH)).toBeCloseTo(1);
    expect(paceOf(0, LENGTH)).toBe(0.5);
  });
});
