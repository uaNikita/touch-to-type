import { describe, expect, it } from 'vitest';

import {
  dateFormatFor,
  filterFrom,
  keyRows,
  missedKeys,
  searchFrom,
  serverRows,
  slowestKeys,
  toSessionRows,
} from './rows';

// the same sessions the server side of this was checked against, so the numbers below are the
// numbers postgres answered with. dates are built from local parts rather than parsed from a
// string: the labels go through date-fns, which formats in local time
const at = (year: number, month: number, day: number) => (
  new Date(year, month - 1, day, 10, 0).getTime()
);

const january = at(2026, 1, 10);
const february = at(2026, 2, 15);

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
      mode: 'race' as const,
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
  it('closes an open end of the range with the sessions themselves', () => {
    const starts = [new Date(2026, 10, 26, 15, 52), new Date(2026, 10, 27, 11, 23)];

    expect(dateFormatFor({}, starts, 'en')).toBe('MMM dd, HH:mm');
    expect(dateFormatFor({ from: new Date(2025, 11, 1) }, starts, 'en')).toBe('yyyy MMM dd, HH:mm');
    expect(dateFormatFor({ to: new Date(2026, 10, 26) }, [starts[0]], 'en')).toBe('HH:mm');
  });

  it('spells the year out when there is nothing to close an open end with', () => {
    expect(dateFormatFor({}, [], 'en')).toBe('yyyy MMM dd, HH:mm');
  });

  it('puts the day first in russian, and leaves the time alone', () => {
    const from = new Date(2026, 0, 1);

    expect(dateFormatFor({ from, to: new Date(2027, 0, 1) }, [], 'ru')).toBe('d MMM yyyy, HH:mm');
    expect(dateFormatFor({ from, to: new Date(2026, 1, 1) }, [], 'ru')).toBe('d MMM, HH:mm');
    expect(dateFormatFor({ from, to: new Date(2026, 0, 1) }, [], 'ru')).toBe('HH:mm');
  });

  it('says only as much of the date as the range needs', () => {
    const from = new Date(2026, 0, 1);

    expect(dateFormatFor({ from, to: new Date(2027, 0, 1) }, [], 'en')).toBe('yyyy MMM dd, HH:mm');
    expect(dateFormatFor({ from, to: new Date(2026, 1, 1) }, [], 'en')).toBe('MMM dd, HH:mm');
    expect(dateFormatFor({ from, to: new Date(2026, 0, 2) }, [], 'en')).toBe('MMM dd, HH:mm');
    expect(dateFormatFor({ from, to: new Date(2026, 0, 1) }, [], 'en')).toBe('HH:mm');
  });
});

describe('serverRows', () => {
  // the characters come through as postgres grouped them; only the sessions are derived, and
  // a timestamp is accepted either as the Date react-router hands over or as the json string
  // it used to arrive as
  it('turns what the loader answered into the rows the charts read', () => {
    const answered = serverRows({
      characters: [{ character: 'a', hits: 15, typos: 0, totalMs: 3000 }],
      sessions: [
        {
          startedAt: new Date(january).toISOString(),
          endedAt: new Date(january + 2 * 60 * 1000).toISOString(),
          hits: 13,
          typos: 2,
          mode: 'learn',
        },
        {
          startedAt: new Date(february),
          endedAt: new Date(february + 60 * 1000),
          hits: 5,
          typos: 0,
          mode: 'practice',
        },
      ],
    }, 'yyyy MMM dd, HH:mm', 'en');

    // the month's name is the locale's, so the same label reads in russian too
    expect(serverRows({ characters: [], sessions: [{
      startedAt: new Date(january), endedAt: new Date(january + 60 * 1000), hits: 5, typos: 0, mode: 'learn',
    }] }, 'd MMM, HH:mm', 'ru').sessions[0].date).toBe('10 янв., 10:00');

    expect(answered.characters).toStrictEqual([{ character: 'a', hits: 15, typos: 0, totalMs: 3000 }]);

    expect(answered.sessions).toStrictEqual([
      {
        date: '2026 Jan 10, 10:00',
        accuracy: (13 / 15) * 100,
        speed_learn: 1.2,
        durability: 120000,
      },
      {
        date: '2026 Feb 15, 10:00',
        accuracy: 100,
        speed_practice: 0.8,
        durability: 60000,
      },
    ]);
  });
});

describe('toSessionRows', () => {
  it('reads speed in words a minute and durability in milliseconds', () => {
    const [row] = toSessionRows(
      [{
        start: january, end: january + 30 * 1000, hits: 31, typos: 0, mode: 'learn',
      }],
      'HH:mm',
      'en',
    );

    // 31 keys are 30 gaps, so half a minute of them is six words, twelve a minute
    expect(row.speed_learn).toBe(12);
    expect(row.durability).toBe(30000);
  });

  // the speed chart draws a series per mode, so a row carries the key of its own mode and none
  // of the others — an absent key leaves a gap where a zero would claim the visitor typed that
  // mode and scored nothing
  it('puts speed under the key of the mode that produced it, and no other', () => {
    const rows = toSessionRows(
      [
        {
          start: january, end: january + 60 * 1000, hits: 101, typos: 0, mode: 'practice',
        },
        {
          start: february, end: february + 60 * 1000, hits: 51, typos: 0, mode: 'race',
        },
      ],
      'HH:mm',
      'en',
    );

    expect(rows[0].speed_practice).toBe(20);
    expect(rows[0].speed_learn).toBeUndefined();
    expect(rows[0].speed_race).toBeUndefined();

    expect(rows[1].speed_race).toBe(10);
    expect(rows[1].speed_practice).toBeUndefined();
  });

  // accuracyOf answers 100 for a run with nothing in it, which is right for a mode reporting a
  // run and wrong on a chart: a session nobody typed in would plot as a perfect one
  it('leaves accuracy out for a session with no presses, rather than plotting it as 100', () => {
    const [typed, empty] = toSessionRows(
      [
        {
          start: january, end: january + 60 * 1000, hits: 9, typos: 1, mode: 'learn',
        },
        {
          start: february, end: february + 60 * 1000, hits: 0, typos: 0, mode: 'learn',
        },
      ],
      'HH:mm',
      'en',
    );

    expect(typed.accuracy).toBe(90);
    expect(empty.accuracy).toBeUndefined();
  });
});

// the panel's own arithmetic. the two lists are the only readers of `total_ms` and of the
// confusion pairs, so what they leave out matters as much as what they rank
describe('keyRows', () => {
  const characters = [
    { character: 'a', hits: 20, typos: 0, totalMs: 4000 },
    { character: 'n', hits: 15, typos: 5, totalMs: 6000 },
    { character: 'q', hits: 2, typos: 1, totalMs: 900 },
    { character: 'z', hits: 8, typos: 4, totalMs: 0 },
  ];

  // ordered by count, the way the query answers
  const confusions = [
    { expected: 'n', actual: 'm', count: 4 },
    { expected: 'n', actual: 'b', count: 1 },
    { expected: 'z', actual: 'x', count: 3 },
  ];

  it('drops a character nobody has typed enough of to judge', () => {
    expect(keyRows(characters, []).map(row => row.character)).toStrictEqual(['a', 'n', 'z']);
  });

  it('averages the time over every press, hit or miss', () => {
    const [a, n] = keyRows(characters, []);

    expect(a.msPerPress).toBe(200);
    expect(n.msPerPress).toBe(300);
    expect(n.accuracy).toBe(0.75);
  });

  it('keeps the worst confusion for a character and no other', () => {
    const [, n] = keyRows(characters, confusions);

    expect(n.confusedWith).toStrictEqual({ character: 'm', count: 4 });
  });

  it('ranks the missed by accuracy and leaves out what was never missed', () => {
    const missed = missedKeys(keyRows(characters, confusions));

    expect(missed.map(row => row.character)).toStrictEqual(['z', 'n']);
  });

  it('ranks the slow by time and leaves out what was never timed', () => {
    const slow = slowestKeys(keyRows(characters, confusions));

    expect(slow.map(row => row.character)).toStrictEqual(['n', 'a']);
  });
});
