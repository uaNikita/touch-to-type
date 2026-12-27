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

import { CAPACITY, RETURN_SECONDS } from '../../../../constants/race.ts';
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

// enough to walk the three-two-one the lobby hands over to — see finalCountdown. there used to
// be a two-second stage in front of it and this was six seconds long
const TO_THE_FLAG = 4100;

const FINISH_GRACE = 1000 * 30;

const RESULTS_GRACE = 1000 * 60;

// how long a racer who went away is waited for, and the poll that notices they never came back
const RETURN_GRACE = RETURN_SECONDS * 1000;

const POLL = 500;

// the lobby's two clocks — see OPEN and GRACE in Race.mts
const OPEN = 15000;

const GRACE = 5000;

// two racers arriving together: the short clock, then three-two-one
const TO_THE_LINE = GRACE + TO_THE_FLAG;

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
    off(event: string, handler: (...args: unknown[]) => void) {
      handlers[event] = (handlers[event] ?? []).filter(one => one !== handler);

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

// a race with two racers, counted down and taking keystrokes. two is not a full field, so the
// lobby has to run out before the countdowns start
const ongoing = () => {
  const race = newRace();
  const one = join(race, fakeSocket('one'));
  const two = join(race, fakeSocket('two'));

  vi.advanceTimersByTime(TO_THE_LINE);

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

  it('runs a lobby nobody else came to, alone', () => {
    const race = newRace();

    join(race, fakeSocket('alone'));

    // joining is the whole of asking for a race: there is no Start to press, so the long clock
    // is already running by the time this returns
    expect(race.status).toBe('waiting for racers');

    vi.advanceTimersByTime(OPEN - 1000);

    // still holding the door open, and this is what a lone visitor's race depends on — it is
    // what the pacemakers used to be for
    expect(race.status).toBe('waiting for racers');

    vi.advanceTimersByTime(1000 + TO_THE_FLAG);

    expect(race.status).toBe('ongoing');
    expect(race.users).toHaveLength(1);
  });

  it('starts on the short clock once there is somebody to race', () => {
    const race = newRace();

    join(race, fakeSocket('one'));
    join(race, fakeSocket('two'));

    vi.advanceTimersByTime(GRACE - 1000);

    expect(race.status).toBe('waiting for racers');

    vi.advanceTimersByTime(1000 + TO_THE_FLAG);

    // well inside the long clock: two people in a room are a race, and what is left to wait for
    // is stragglers rather than company
    expect(race.status).toBe('ongoing');
  });

  it('never lets an arrival push the start past the long clock', () => {
    const race = newRace();

    join(race, fakeSocket('one'));

    vi.advanceTimersByTime(OPEN - 2000);

    // the short clock would ask for five more seconds, and it does not get them: `openAt` is
    // set once and never moved, which is what makes a trickle of arrivals unable to hold the
    // start line at all
    join(race, fakeSocket('two'));

    vi.advanceTimersByTime(2000 + TO_THE_FLAG);

    expect(race.status).toBe('ongoing');
  });

  it('takes the short clock away when the room drops back to one', () => {
    const race = newRace();

    join(race, fakeSocket('one'));

    const two = join(race, fakeSocket('two'));

    vi.advanceTimersByTime(2000);

    race.dropRacer(two);

    // the short clock was waiting for stragglers to a race, and there is no race to straggle to
    // any more — so the five seconds it had left do not fire
    vi.advanceTimersByTime(GRACE + TO_THE_FLAG);

    expect(race.status).toBe('waiting for racers');

    vi.advanceTimersByTime(OPEN);

    expect(race.status).not.toBe('waiting for racers');
  });

  it('starts at once on a full room', () => {
    const race = newRace();

    for (let i = 0; i < CAPACITY; i += 1) {
      join(race, fakeSocket(`racer_${i}`));
    }

    // nobody left to wait for, so neither clock has anything to say
    expect(race.status).toBe('final countdown');
  });

  it('shuts the door before the gun rather than at it', () => {
    const race = newRace();

    join(race, fakeSocket('one'));
    join(race, fakeSocket('two'));

    vi.advanceTimersByTime(GRACE);

    // three-two-one is still a status nobody has raced in, so `isOpen` is true and a racer
    // leaving now loses their lane — but handing a newcomer a text a second before the gun is
    // the worst thing the mode can do to them, and that is the other predicate
    expect(race.status).toBe('final countdown');
    expect(race.isOpen).toBe(true);
    expect(race.isJoinable).toBe(false);
  });

  it('shuts the door on a full room', () => {
    const race = newRace();

    for (let i = 0; i < CAPACITY; i += 1) {
      join(race, fakeSocket(`racer_${i}`));
    }

    expect(race.isJoinable).toBe(false);
  });

  it('takes the lane of a racer who leaves before the gun', () => {
    const race = newRace();

    const one = join(race, fakeSocket('one'));
    join(race, fakeSocket('two'));

    race.dropRacer(one);

    // they never raced, so there is no lane of theirs to abandon on the track — and the animal
    // goes back into circulation
    expect(race.users).toHaveLength(1);
    expect(race.users[0].dropped).toBeFalsy();
  });

  it('ends a lobby the last racer walked out of', () => {
    const race = newRace();

    const alone = join(race, fakeSocket('alone'));

    race.dropRacer(alone);

    expect(race.status).toBe('endend');
  });

  it('keeps an anonymous racer out of the results', () => {
    const handed: RaceResult[][] = [];
    const race = newRace(undefined, results => handed.push(results));

    join(race, fakeSocket('account_1', 'user'));
    join(race, fakeSocket('nobody'));

    vi.advanceTimersByTime(TO_THE_LINE);

    race.end();

    const [field] = handed;

    // one row, for the one racer with an account — and the field is what it says: two lanes,
    // because that is what they raced
    expect(field.map(({ userId }) => userId)).toEqual(['account_1']);
    expect(field[0].fieldSize).toBe(2);
  });

  it('ends as soon as the last racer finishes', () => {
    const { race, one, two } = ongoing();

    one.type(TEXT, 0, () => {});

    expect(race.status).toBe('ongoing');

    two.type(TEXT, 0, () => {});

    expect(race.status).toBe('endend');
  });

  it('gives the rest of the field a deadline once the first racer finishes', () => {
    const { race, one } = ongoing();

    one.type(TEXT, 0, () => {});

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

    one.type(TEXT, 0, () => {});

    const [{ time }] = race.users;

    // four seconds of typing, where ten had passed since the racer joined the lobby: the wire
    // used to carry `start`, stamped on the way in, so both countdowns counted as time over
    // the text and whoever waited longest looked slowest
    expect(time).toBeGreaterThanOrEqual(4000);
    expect(time).toBeLessThan(4200);
  });

  it('stops waiting for a racer who went away and stayed away', () => {
    const { race, one, two } = ongoing();

    one.type(TEXT, 0, () => {});

    race.dropRacer(two);

    vi.advanceTimersByTime(RETURN_GRACE - 1);

    expect(race.status).toBe('ongoing');

    vi.advanceTimersByTime(POLL);

    expect(race.status).toBe('endend');
  });

  // a reload is a socket closing and another opening, and alone there is nobody else to keep the
  // race going in between: it used to be over before the page came back
  it('lets a racer who is alone reload and type on', () => {
    const race = newRace();
    const alone = join(race, fakeSocket('one'));

    vi.advanceTimersByTime(OPEN + TO_THE_FLAG);

    alone.type(TEXT.slice(0, 3), 0, () => {});
    race.dropRacer(alone);

    vi.advanceTimersByTime(3000);

    alone.setSocket(fakeSocket('one') as unknown as RaceSocket);

    vi.advanceTimersByTime(RETURN_GRACE * 2);

    expect(race.status).toBe('ongoing');
    expect(race.users[0].dropped).toBe(false);

    alone.type(TEXT.slice(3), 0, () => {});

    expect(race.status).toBe('endend');
  });

  // alone there is nobody else to keep the race going, so a reload or a second without a network
  // used to end it under the visitor
  it('gives a racer whose connection blinked their race back', () => {
    const race = newRace();
    const before = fakeSocket('alone');
    const racer = join(race, before);

    vi.advanceTimersByTime(OPEN + TO_THE_FLAG);

    racer.type(TEXT.slice(0, 3), 0);
    before.fire('disconnect');

    vi.advanceTimersByTime(RETURN_GRACE / 2);
    racer.setSocket(fakeSocket('alone') as unknown as RaceSocket);
    vi.advanceTimersByTime(RETURN_GRACE);

    expect(race.status).toBe('ongoing');
    expect(race.users[0].dropped).toBe(false);
    expect(racer.typed).toBe(TEXT.slice(0, 3));
  });

  it('keeps a dropped racer on the track', () => {
    const { race, two } = ongoing();

    race.dropRacer(two);

    expect(race.users).toHaveLength(2);
    expect(race.users[1].dropped).toBe(true);
  });

  it('makes nothing of a racer leaving a race that is already over', () => {
    const { race, one, two } = ongoing();

    one.type(TEXT, 0, () => {});
    two.type(TEXT, 0, () => {});

    expect(race.status).toBe('endend');

    race.dropRacer(two);

    // the race is still readable for a minute after the flag, so a visitor who navigated out of
    // one and came back to read it used to find their own lane labelled *left*
    expect(race.users[1].dropped).toBe(false);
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

    race.end();

    vi.advanceTimersByTime(TO_THE_LINE);

    // the lobby's clock was mid-flight, and a countdown left running used to carry the machine
    // through 'final countdown' and into 'ongoing' after the race had already been called
    expect(race.status).toBe('endend');
  });

  it('hands every racer their own animal', () => {
    const race = newRace();

    join(race, fakeSocket('one'));
    join(race, fakeSocket('two'));

    const [{ animal }, { animal: other }] = race.users;

    expect(animal).not.toBe(other);
  });

  it('hands over one result per signed-in racer at the flag', () => {
    const handed: RaceResult[][] = [];
    const race = newRace(undefined, results => handed.push(results));

    const one = join(race, fakeSocket('account_1', 'user'));

    join(race, fakeSocket('account_2', 'user'));
    join(race, fakeSocket('tt_anonymous_id-value'));

    vi.advanceTimersByTime(TO_THE_LINE);

    one.type(TEXT, 0, () => {});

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

  it('moves a finished race from the one lookup to the other', () => {
    const race = newRace();

    join(race, fakeSocket('one'));
    store.add(race);

    expect(store.findByParticipant('one')).toBe(race);
    expect(store.findFinishedByParticipant('one')).toBeUndefined();

    race.end();

    // this is what locked a visitor out of the mode: the first race they ever ran answered
    // here forever, so quick start refused them and the layout redirected them back into it
    expect(store.findByParticipant('one')).toBeUndefined();

    // and this is the other half of that — a race nobody is in is still a race somebody has
    // just run, and it is the only way a reload finds its way back to the result
    expect(store.findFinishedByParticipant('one')).toBe(race);

    store.remove(race);
  });

  it('hands back a race that stopped waiting for its racer, marked as left', () => {
    const { race, one, two } = ongoing();

    store.add(race);

    one.type(TEXT, 0, () => {});
    race.dropRacer(two);

    vi.advanceTimersByTime(RETURN_GRACE + POLL);

    expect(race.status).toBe('endend');
    expect(store.findFinishedByParticipant('two')).toBe(race);

    // which is what the page reads to say why it stopped
    expect(race.users[1]).toMatchObject({ dropped: true, time: undefined });

    store.remove(race);
  });

  it('answers with the last of two finished races', () => {
    const races = [newRace(), newRace()];

    races.forEach(race => {
      join(race, fakeSocket('one'));
      store.add(race);
      race.end();
    });

    expect(store.findFinishedByParticipant('one')).toBe(races[1]);

    races.forEach(store.remove);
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

// the ack is the only channel a racer's own client has back, and it now promises an answer on
// every path — the client marks a chunk sent when one arrives, so a path that says nothing
// leaves that client unable to tell a chunk that landed from one still in flight
describe('Racer.type', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('answers a chunk it took with no error', () => {
    const { one } = ongoing();
    const answers: (string | undefined)[] = [];

    one.type(TEXT.slice(0, 3), 0, error => answers.push(error));

    expect(answers).toStrictEqual([undefined]);
    expect(one.typed).toBe(TEXT.slice(0, 3));
  });

  it('answers a chunk it refused with the reason, and takes none of it', () => {
    const { one } = ongoing();
    const answers: (string | undefined)[] = [];

    one.type('zzz', 0, error => answers.push(error));

    expect(answers).toStrictEqual(['mismatch']);
    expect(one.typed, 'a refused chunk is not half-applied').toBe('');
  });

  // a client may emit without one, and calling an absent callback throws on the socket's own
  // stack — which reaches the process rather than the racer who sent it
  it('survives an emit that carried no ack at all', () => {
    const { one } = ongoing();

    expect(() => one.type('zzz', 0)).not.toThrow();
    expect(() => one.type(TEXT.slice(0, 1), 0)).not.toThrow();
  });

  it('survives something else sent where the ack goes', () => {
    const { one } = ongoing();
    const ack = 'not a function' as unknown as () => void;

    expect(() => one.type(TEXT.slice(0, 1), 0, ack)).not.toThrow();
    expect(one.typed).toBe(TEXT.slice(0, 1));
  });

  // a rematch runs over the socket the last race ran over. the racer of a finished race used to
  // go on listening there, and refused the first characters of the next one before its own racer
  // was asked
  it('leaves the next race on the same socket to its own racer', () => {
    const socket = fakeSocket('one');
    const first = newRace();

    join(first, socket);
    first.end();

    const rematch = newRace();
    const racer = join(rematch, socket);

    vi.advanceTimersByTime(OPEN + TO_THE_FLAG);

    const answers: unknown[] = [];

    socket.fire('type', TEXT.slice(0, 3), 0, (error?: string) => answers.push(error));

    expect(answers).toStrictEqual([undefined]);
    expect(racer.typed).toBe(TEXT.slice(0, 3));
  });

  // the count is reported rather than observed, so the most this can do is refuse a value that
  // is not a count — a lane's Errors column has to hold something a browser can render
  it('keeps the last plausible typo count and ignores the rest', () => {
    const { one } = ongoing();

    one.type('', 4);
    expect(one.typos).toBe(4);

    one.type('', -1);
    one.type('', 'lots' as unknown as number);
    expect(one.typos, 'neither is a count').toBe(4);
  });
});
