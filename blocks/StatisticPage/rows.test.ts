import { describe, expect, it } from 'vitest';

import {
  dateFormatFor, filterFrom, localRows, searchFrom, serverRows, toSessionRows,
} from './rows';

import type { Session } from 'constants/defaultState';

// the same three sessions the server side of this was checked against, so the numbers below
// are the numbers postgres answered with. dates are built from local parts rather than parsed
// from a string: the labels go through date-fns, which formats in local time
const at = (year: number, month: number, day: number) => (
  new Date(year, month - 1, day, 10, 0).getTime()
);

const session = (
  mode: Session['mode'],
  keyboard: string,
  start: number,
  minutes: number,
  presses: Session['presses'],
): Session => ({
  mode, keyboard, start, end: start + minutes * 60 * 1000, presses, confusions: [],
});

const january = at(2026, 1, 10);
const february = at(2026, 2, 15);
const march = at(2026, 3, 20);

const statistic: Session[] = [
  session('syllable', 'english', january, 2, [
    { character: 'a', hits: 10 },
    { character: 'b', hits: 3, typos: 2 },
  ]),
  session('practice', 'english', february, 1, [
    { character: 'a', hits: 5 },
  ]),
  session('syllable', 'russian', march, 3, [
    { character: 'c', hits: 7, typos: 1 },
  ]),
];

const rows = (filter = {}) => localRows(statistic, filter, dateFormatFor(filter));

describe('searchFrom', () => {
  it('asks for everything when nothing is filtered', () => {
    expect(String(searchFrom({}))).toBe('');
  });

  it('writes the dates as epoch milliseconds', () => {
    const from = new Date(2026, 0, 1);

    expect(String(searchFrom({ mode: 'practice', keyboard: 'russian', from }))).toBe(
      `mode=practice&keyboard=russian&from=${from.getTime()}`,
    );
  });
});

describe('filterFrom', () => {
  it('reads back what searchFrom wrote', () => {
    const filter = {
      mode: 'game' as const,
      keyboard: 'english',
      from: new Date(2026, 0, 1),
      to: new Date(2026, 1, 2),
    };

    expect(filterFrom(searchFrom(filter))).toEqual(filter);
  });

  it('is empty for an empty query string', () => {
    expect(filterFrom(new URLSearchParams())).toEqual({
      mode: undefined,
      keyboard: undefined,
      from: undefined,
      to: undefined,
    });
  });

  it('ignores a mode it does not know and a date that is not a number', () => {
    const params = new URLSearchParams('mode=telepathy&from=yesterday');

    expect(filterFrom(params)).toEqual({
      mode: undefined,
      keyboard: undefined,
      from: undefined,
      to: undefined,
    });
  });
});

describe('dateFormatFor', () => {
  it('spells the year out when the range is open', () => {
    expect(dateFormatFor({})).toBe('yyyy MMM dd, HH:mm');
    expect(dateFormatFor({ from: new Date(2026, 0, 1) })).toBe('yyyy MMM dd, HH:mm');
  });

  it('says only as much of the date as the range needs', () => {
    const from = new Date(2026, 0, 1);

    expect(dateFormatFor({ from, to: new Date(2027, 0, 1) })).toBe('yyyy MMM dd, HH:mm');
    expect(dateFormatFor({ from, to: new Date(2026, 1, 1) })).toBe('MMM dd, HH:mm');
    expect(dateFormatFor({ from, to: new Date(2026, 0, 2) })).toBe('dd, HH:mm');
    expect(dateFormatFor({ from, to: new Date(2026, 0, 1) })).toBe('HH:mm');
  });
});

describe('localRows', () => {
  it('sums each character over every session, ordered like the query', () => {
    expect(rows().characters).toStrictEqual([
      { character: 'a', hits: 15, typos: 0 },
      { character: 'b', hits: 3, typos: 2 },
      { character: 'c', hits: 7, typos: 1 },
    ]);
  });

  // speed lands under the key of the session's own mode, which is what lets the chart draw a
  // series per mode instead of one mixed line across three things that measure differently
  it('sums each session over its own characters', () => {
    expect(rows().sessions).toStrictEqual([
      {
        date: '2026 Jan 10, 10:00', hits: 13, typos: 2, speed_syllable: 6.5, durability: 120000,
      },
      {
        date: '2026 Feb 15, 10:00', hits: 5, typos: 0, speed_practice: 5, durability: 60000,
      },
      {
        date: '2026 Mar 20, 10:00', hits: 7, typos: 1, speed_syllable: 7 / 3, durability: 180000,
      },
    ]);
  });

  it('filters by mode', () => {
    const { characters, sessions } = rows({ mode: 'syllable' });

    expect(sessions).toHaveLength(2);
    expect(characters).toStrictEqual([
      { character: 'a', hits: 10, typos: 0 },
      { character: 'b', hits: 3, typos: 2 },
      { character: 'c', hits: 7, typos: 1 },
    ]);
  });

  it('filters by keyboard', () => {
    const { characters, sessions } = rows({ keyboard: 'russian' });

    expect(sessions).toHaveLength(1);
    expect(characters).toStrictEqual([{ character: 'c', hits: 7, typos: 1 }]);
  });

  it('bounds the range by the session rather than the keystroke', () => {
    expect(rows({ from: new Date(2026, 1, 1), to: new Date(2026, 1, 28) }).sessions)
      .toHaveLength(1);
  });

  it('includes the whole of a day picked for both ends', () => {
    // both dates arrive at midnight: `from` is strictly greater than the start of the day
    // and `to` is compared against the end of it, so the day itself is inside the range
    expect(rows({ from: new Date(2026, 2, 20), to: new Date(2026, 2, 20) }).sessions)
      .toHaveLength(1);

    expect(rows({ from: new Date(2026, 2, 21), to: new Date(2026, 2, 21) }).sessions)
      .toHaveLength(0);
  });

  it('reads an absent count as zero', () => {
    const partial = [session('practice', 'english', january, 1, [{ character: 'a' }])];

    expect(localRows(partial, {}, 'HH:mm').characters)
      .toStrictEqual([{ character: 'a', hits: 0, typos: 0 }]);
  });

  it('has nothing to draw when the filter excludes everything', () => {
    expect(rows({ keyboard: 'nothing' })).toStrictEqual({ characters: [], sessions: [] });
  });
});

describe('serverRows', () => {
  it('agrees with the local path on the same sessions', () => {
    const answered = serverRows({
      characters: [{ character: 'a', hits: 15, typos: 0 }],
      sessions: [
        {
          startedAt: new Date(january).toISOString(),
          endedAt: new Date(january + 2 * 60 * 1000).toISOString(),
          hits: 13,
          typos: 2,
          mode: 'syllable',
        },
      ],
    }, 'yyyy MMM dd, HH:mm');

    expect(answered.sessions).toStrictEqual([
      {
        date: '2026 Jan 10, 10:00',
        hits: 13,
        typos: 2,
        speed_syllable: 6.5,
        durability: 120000,
      },
    ]);
  });
});

describe('toSessionRows', () => {
  it('reads speed in characters a minute and durability in milliseconds', () => {
    const [row] = toSessionRows(
      [{
        start: january, end: january + 30 * 1000, hits: 30, typos: 0, mode: 'syllable',
      }],
      'HH:mm',
    );

    expect(row.speed_syllable).toBe(60);
    expect(row.durability).toBe(30000);
  });

  // the speed chart draws a series per mode, so a row carries the key of its own mode and none
  // of the others — an absent key leaves a gap where a zero would claim the visitor typed that
  // mode and scored nothing
  it('puts speed under the key of the mode that produced it, and no other', () => {
    const rows = toSessionRows(
      [
        {
          start: january, end: january + 60 * 1000, hits: 100, typos: 0, mode: 'practice',
        },
        {
          start: february, end: february + 60 * 1000, hits: 50, typos: 0, mode: 'game',
        },
      ],
      'HH:mm',
    );

    expect(rows[0].speed_practice).toBe(100);
    expect(rows[0].speed_syllable).toBeUndefined();
    expect(rows[0].speed_game).toBeUndefined();

    expect(rows[1].speed_game).toBe(50);
    expect(rows[1].speed_practice).toBeUndefined();
  });
});
