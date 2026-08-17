// the race lifecycle, and the first test under the `server` project — which existed with
// nothing in it, waiting for exactly this: a status machine node runs by itself, driven by
// timers, where every failure is a race that hangs rather than a value that comes out wrong.
//
// what is pinned here is the set of ways a race used to never end. a racer who closed the tab
// held the field forever, because the race only finished when every lane reached the flag. a
// finished race was never forgotten, so the visitor who ran it was still "in" it for as long as
// the process lived and could never start another. and a countdown that was still ticking when
// the race ended walked the machine on past the finish.
//
// the namespace is stubbed because broadcasting is not what is under test — attaching a real
// socket.io server would mean an http server, and none of these questions need one.

import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';

import { FIELD } from '../../../../constants/race.ts';
import Race from './Race.mts';
import * as store from './store.mts';

// erased at build, so the query module this names — and the connection pool behind it — never
// enters the graph. that is the whole reason the results are handed to a callback rather than
// written by `Race` itself
import type { RaceResult } from '../../../queries/race.mts';
import type { RaceSocket } from './types.mts';

// hoisted above the imports above it, which is what lets Race be imported normally
vi.mock('./namespace.mts', () => ({
  default: { to: () => ({ emit: () => {} }) },
}));

const TEXT = 'the quick brown fox';

// enough to walk the two countdowns: two seconds of waiting for racers, then four of the
// final three-two-one — see waitRacers and finalCountdown
const TO_THE_FLAG = 6100;

const FINISH_GRACE = 1000 * 30;

const RESULTS_GRACE = 1000 * 60;

// how long a lobby holds before another pacemaker joins it — see FILL_EVERY in Race.mts
const FILL_EVERY = 2000;

// what Racer.setSocket needs and nothing more: somewhere to register a handler, a room to
// join, and a way for the test to fire one back
const fakeSocket = (participant: string, type: 'user' | 'anonymous' = 'anonymous') => {
  const handlers: Record<string, ((...args: unknown[]) => void)[]> = {};

  const socket = {
    participant,
    type,
    join: () => {},
    on(event: string, handler: (...args: unknown[]) => void) {
      handlers[event] = [...handlers[event] ?? [], handler];

      return socket;
    },
    fire(event: string, ...args: unknown[]) {
      handlers[event]?.forEach(handler => handler(...args));
    },
  };

  return socket;
};

type FakeSocket = ReturnType<typeof fakeSocket>;

const join = (race: Race, socket: FakeSocket) => (
  race.addRacer(socket as unknown as RaceSocket)
);

const newRace = (
  onEnd?: (race: Race) => void,
  onResults?: (results: RaceResult[]) => void,
) => new Race({
  id: 'a'.repeat(16),
  type: 'quick',
  language: 'english',
  text: TEXT,
  textId: 1,
  onEnd,
  onResults,
});

// a race with two racers, counted down and taking keystrokes
const ongoing = () => {
  const race = newRace();
  const one = join(race, fakeSocket('one'));
  const two = join(race, fakeSocket('two'));

  race.waitMinimumRacers();

  vi.advanceTimersByTime(TO_THE_FLAG);

  return { race, one, two };
};

describe('Race', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  // handing the clock back matters here rather than being tidiness: vitest's own teardown runs
  // on timers, and a file that finishes with fake ones still installed has been seen to fail the
  // run with four errors out of `listOnTimeout` while every test in it passed
  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts down to ongoing once a second racer joins', () => {
    const { race } = ongoing();

    expect(race.status).toBe('ongoing');
  });

  it('fills a lobby nobody came to, and then runs it', () => {
    const race = newRace();

    join(race, fakeSocket('alone'));

    // joining is the whole of asking for a race: there is no Start to press, so the lobby is
    // already waiting by the time this returns
    expect(race.status).toBe('waiting at least one more racer');

    vi.advanceTimersByTime(FILL_EVERY);

    expect(race.users).toHaveLength(2);
    expect(race.users[1].bot).toBe(true);

    // one pacemaker is not a field, and a pacemaker arriving deliberately does not start the
    // race — otherwise the first one to turn up would end the filling
    expect(race.status).toBe('waiting at least one more racer');

    vi.advanceTimersByTime(FILL_EVERY);

    expect(race.users).toHaveLength(FIELD);
    expect(race.status).not.toBe('waiting at least one more racer');

    vi.advanceTimersByTime(TO_THE_FLAG);

    expect(race.status).toBe('ongoing');
  });

  it('leaves a lobby two people are in alone', () => {
    const race = newRace();

    join(race, fakeSocket('one'));
    join(race, fakeSocket('two'));

    vi.advanceTimersByTime(FILL_EVERY * 4);

    // the second person is what a lobby is held open for, so it closed — and a race with people
    // in it is not one to put a machine into
    expect(race.users).toHaveLength(2);
    expect(race.users.some(({ bot }) => bot)).toBe(false);
  });

  it('runs the pacemakers only once the gun goes off, and finishes with them', () => {
    const race = newRace();

    join(race, fakeSocket('alone'));

    vi.advanceTimersByTime(FILL_EVERY * 2);

    // still in the countdown: a pacemaker waits like everybody else
    expect(race.users.every(({ progress }) => progress === 0)).toBe(true);

    vi.advanceTimersByTime(TO_THE_FLAG);
    vi.advanceTimersByTime(30000);

    // TEXT is nineteen characters and the slowest pacemaker runs at 90 a minute at the least,
    // so half a minute is long past enough for both of them to be over the line
    expect(race.users.filter(({ bot }) => bot).every(({ time }) => time)).toBe(true);
  });

  it('keeps a pacemaker out of the results', () => {
    const handed: RaceResult[][] = [];
    const race = newRace(undefined, results => handed.push(results));

    join(race, fakeSocket('account_1', 'user'));

    vi.advanceTimersByTime(FILL_EVERY * 2 + TO_THE_FLAG);

    race.end();

    const [field] = handed;

    // one row, for the one racer with an account — and the field is what it says: three lanes
    expect(field.map(({ userId }) => userId)).toEqual(['account_1']);
    expect(field[0].fieldSize).toBe(FIELD);
  });

  it('ends as soon as the last racer finishes', () => {
    const { race, one, two } = ongoing();

    one.type(TEXT, () => {});

    expect(race.status).toBe('ongoing');

    two.type(TEXT, () => {});

    expect(race.status).toBe('endend');
  });

  it('gives the rest of the field a deadline once the first racer finishes', () => {
    const { race, one } = ongoing();

    one.type(TEXT, () => {});

    vi.advanceTimersByTime(FINISH_GRACE - 1);

    expect(race.status).toBe('ongoing');

    vi.advanceTimersByTime(1);

    // the other racer never typed another character, and the race is over anyway. this is the
    // one that used to hang: `end` only ran when every lane read 1
    expect(race.status).toBe('endend');
  });

  it('measures a finish from the gun rather than from when the racer joined', () => {
    const { race, one } = ongoing();

    vi.advanceTimersByTime(4000);

    one.type(TEXT, () => {});

    const [{ time }] = race.users;

    // four seconds of typing, where ten had passed since the racer joined the lobby: the wire
    // used to carry `start`, stamped on the way in, so both countdowns counted as time over
    // the text and whoever waited longest looked slowest
    expect(time).toBeGreaterThanOrEqual(4000);
    expect(time).toBeLessThan(4200);
  });

  it('stops waiting for a racer whose socket went away', () => {
    const { race, one, two } = ongoing();

    one.type(TEXT, () => {});

    race.dropRacer(two);

    expect(race.status).toBe('endend');
  });

  it('keeps a dropped racer on the track', () => {
    const { race, two } = ongoing();

    race.dropRacer(two);

    expect(race.users).toHaveLength(2);
    expect(race.users[1].dropped).toBe(true);
  });

  it('takes a racer out of the lobby entirely, and closes a lobby nobody is left in', () => {
    const race = newRace();
    const one = join(race, fakeSocket('one'));
    const two = join(race, fakeSocket('two'));

    race.dropRacer(one);

    expect(race.users).toHaveLength(1);
    expect(race.status).not.toBe('endend');

    race.dropRacer(two);

    expect(race.status).toBe('endend');
  });

  it('stops every timer it has running', () => {
    const race = newRace();

    join(race, fakeSocket('one'));
    join(race, fakeSocket('two'));

    race.waitMinimumRacers();

    race.end();

    vi.advanceTimersByTime(TO_THE_FLAG);

    // the countdown was mid-flight, and it used to carry the machine through 'final countdown'
    // and into 'ongoing' after the race had already been called
    expect(race.status).toBe('endend');
  });

  it('hands every racer their own animal', () => {
    const race = newRace();

    join(race, fakeSocket('one'));
    join(race, fakeSocket('two'));

    const [{ name }, { name: other }] = race.users;

    expect(name).not.toBe(other);
  });

  it('hands over one result per signed-in racer at the flag', () => {
    const handed: RaceResult[][] = [];
    const race = newRace(undefined, results => handed.push(results));

    const one = join(race, fakeSocket('account_1', 'user'));

    join(race, fakeSocket('account_2', 'user'));
    join(race, fakeSocket('tt_anonymous_id-value'));

    race.waitMinimumRacers();

    vi.advanceTimersByTime(TO_THE_FLAG);

    one.type(TEXT, () => {});

    vi.advanceTimersByTime(FINISH_GRACE);

    expect(handed).toHaveLength(1);

    const [field] = handed;

    // the anonymous racer has no row — /race/laps is behind an account — and the racer who
    // reached the flag is placed ahead of the one who did not
    expect(field.map(({ userId, place }) => [userId, place]))
      .toEqual([['account_1', 1], ['account_2', 2]]);

    // …but they were still on the track: the field is how many raced, not how many were kept
    expect(field[0].fieldSize).toBe(3);
  });

  it('keeps the participant off the wire', () => {
    const race = newRace();

    join(race, fakeSocket('tt_anonymous_id-value'));

    expect(JSON.stringify(race.users)).not.toContain('tt_anonymous_id-value');
  });
});

describe('the store', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  // handing the clock back matters here rather than being tidiness: vitest's own teardown runs
  // on timers, and a file that finishes with fake ones still installed has been seen to fail the
  // run with four errors out of `listOnTimeout` while every test in it passed
  afterEach(() => {
    vi.useRealTimers();
  });

  it('does not count a finished race as one you are in', () => {
    const race = newRace();

    join(race, fakeSocket('one'));
    store.add(race);

    expect(store.findByParticipant('one')).toBe(race);

    race.end();

    // this is what locked a visitor out of the mode: the first race they ever ran answered
    // here forever, so quick start refused them and the layout redirected them back into it
    expect(store.findByParticipant('one')).toBeUndefined();

    store.remove(race);
  });

  it('forgets a finished race once its results have had their while', () => {
    const race = newRace(store.remove);

    join(race, fakeSocket('one'));
    store.add(race);

    race.end();

    // still answerable by id, so a reload of the results finds the race rather than an error
    expect(store.findById(race.id)).toBe(race);

    vi.advanceTimersByTime(RESULTS_GRACE);

    expect(store.findById(race.id)).toBeUndefined();
  });
});
