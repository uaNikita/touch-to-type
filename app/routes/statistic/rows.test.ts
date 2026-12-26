import { describe, expect, it } from 'vitest';

import {
  CALENDAR_WEEKS,
  calendarColumns,
  calendarSince,
  calendarTotals,
  calendarWeeks,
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

describe('calendarWeeks', () => {
  // a wednesday, built from local parts like everything above: the calendar's days are the
  // zone's own, so the test holds whatever zone it runs in
  const today = new Date(2026, 11, 23, 15, 0);
  const local = (month: number, day: number, hour: number, minute = 0) => (
    new Date(2026, month - 1, day, hour, minute).getTime()
  );
  const minutes = (count: number) => count * 60 * 1000;

  it('draws twelve weeks of seven, starting on the day it is told and ending this week', () => {
    const weeks = calendarWeeks([], today, 1);

    expect(weeks).toHaveLength(CALENDAR_WEEKS);
    expect(weeks.every(week => week.length === 7)).toBe(true);
    expect(weeks.every(week => week[0].date.getDay() === 1)).toBe(true);
    expect(weeks.at(-1)!.map(day => day.date.getDate()))
      .toStrictEqual([21, 22, 23, 24, 25, 26, 27]);
  });

  it('leaves the rest of this week ahead rather than empty', () => {
    const ahead = calendarWeeks([], today, 1).at(-1)!.map(day => day.ahead);

    expect(ahead).toStrictEqual([false, false, false, true, true, true, true]);
  });

  it('starts a week on sunday where the locale does', () => {
    expect(calendarWeeks([], today, 0)[0][0].date.getDay()).toBe(0);
  });

  it('sums a day out of its quarters, and puts a late one on the day it started', () => {
    const slots = [
      { at: local(12, 22, 9), ms: minutes(4) },
      { at: local(12, 22, 23, 45), ms: minutes(3) },
      { at: local(12, 23, 0), ms: minutes(20) },
    ];
    const [monday, tuesday, wednesday] = calendarWeeks(slots, today, 1).at(-1)!;

    expect(monday.ms).toBe(0);
    expect(tuesday.ms).toBe(minutes(7));
    expect(wednesday.ms).toBe(minutes(20));
  });

  it('shades a day by its minutes: under ten, ten to thirty, thirty and more', () => {
    const slots = [
      { at: local(12, 21, 9), ms: minutes(9.9) },
      { at: local(12, 22, 9), ms: minutes(10) },
      { at: local(12, 23, 9), ms: minutes(30) },
    ];
    const levels = calendarWeeks(slots, today, 1).at(-1)!.map(day => day.level);

    expect(levels).toStrictEqual([1, 2, 3, 0, 0, 0, 0]);
  });

  it('counts the days and the time inside the grid, and nothing older', () => {
    const slots = [
      { at: local(9, 1, 9), ms: minutes(50) },
      { at: local(12, 1, 9), ms: minutes(5) },
      { at: local(12, 1, 18), ms: minutes(5) },
      { at: local(12, 22, 9), ms: minutes(15) },
    ];

    expect(calendarTotals(calendarWeeks(slots, today, 1))).toStrictEqual({
      days: 2,
      ms: minutes(25),
    });
  });

  it('asks for enough to fill the first day in any zone', () => {
    const first = calendarWeeks([], today, 1)[0][0].date.getTime();
    const fourteenHours = 14 * 60 * minutes(1);

    expect(calendarSince(today).getTime()).toBeLessThan(first - fourteenHours);
  });
});

describe('calendarColumns', () => {
  const columnsOn = (today: Date) => calendarColumns(calendarWeeks([], today, 1));

  const names = (today: Date) => (
    columnsOn(today).map(({ month }) => month && month.getMonth() + 1)
  );

  const dates = (today: Date, column: number) => (
    columnsOn(today)[column].days.map(day => day?.date.getDate())
  );

  it('names a month over its first day, and the first column after its own', () => {
    // october 5th to december 23rd
    expect(names(new Date(2026, 11, 23))).toStrictEqual([
      10, undefined, undefined, undefined, 11, undefined, undefined,
      undefined, undefined, undefined, 12, undefined, undefined, undefined,
    ]);
  });

  it('splits a week two months share into a column each', () => {
    // november starts on a sunday
    const today = new Date(2026, 11, 23);

    expect(dates(today, 3)).toStrictEqual([26, 27, 28, 29, 30, 31, undefined]);
    expect(dates(today, 4)).toStrictEqual([
      undefined, undefined, undefined, undefined, undefined, undefined, 1,
    ]);
  });

  it('leaves a column empty before a month that starts with the week', () => {
    // april 20th to july 8th, and june 1st is a monday
    const today = new Date(2026, 6, 8);

    expect(dates(today, 7)).toStrictEqual(Array.from({ length: 7 }, () => undefined));
    expect(dates(today, 8)).toStrictEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('leaves out the days that have not come yet', () => {
    // a wednesday, with january 1st later in its week
    const today = new Date(2026, 11, 30);

    expect(dates(today, 13)).toStrictEqual([
      28, 29, 30, undefined, undefined, undefined, undefined,
    ]);
    expect(columnsOn(today)).toHaveLength(14);
  });

  it('leaves the first column unnamed when the second names a month', () => {
    // september 28th onwards, so october 1st is in the first week
    expect(names(new Date(2026, 11, 16)).slice(0, 2)).toStrictEqual([undefined, 10]);
  });
});
