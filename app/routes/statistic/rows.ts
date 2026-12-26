// what the charts and the practice calendar are drawn from, and the arithmetic that gets there.
// it is a module of its own rather than part of index.tsx because the two directions of the
// query string have to agree with each other and with the comparisons
// server/queries/statistic.mts makes, and because speed, accuracy, durability and the days are
// derived here rather than answered by postgres. nothing
// here touches react or the dom, which is what lets that agreement be a test rather than a claim.

import { addDays, differenceInCalendarMonths, format, startOfDay, startOfWeek, subWeeks } from 'date-fns';
import type { Day } from 'date-fns';

import type { UserMode } from 'constants/defaultState';
import { accuracyOf, wpmOf } from 'constants/metrics';
import { DATE_LOCALES } from 'utils/dates';
import type { Locale } from 'utils/locale';

export interface CharacterRow {
  character: string;
  hits: number;
  typos: number;
  totalMs: number;
}

export interface ConfusionRow {
  expected: string;
  actual: string;
  count: number;
}

// one character as the panel reads it: what it cost to type, and what turned up instead when it
// went wrong. `msPerPress` is 0 for anything typed before the timing was recorded, which is why
// the slow list drops those rather than ranking them as instant
export interface KeyRow {
  character: string;
  presses: number;
  typos: number;
  accuracy: number;
  msPerPress: number;
  confusedWith?: { character: string; count: number };
}

// speed carries one key per mode rather than a single number, because the three modes are not
// comparable: learn lessons are short words drawn from a handful of unlocked letters,
// practice is real prose with punctuation and capitals, and a race is a shared text typed
// against other people, under the pressure of that. One mixed series moves when the visitor
// changes mode rather than when their typing improves — which is a chart that looks sensible
// and lies.
//
// exactly one key is set per row, since a session has exactly one mode, and recharts leaves a
// gap for a key a row does not carry rather than drawing a zero. that is what a mode nobody
// typed in during that session should look like
type SpeedByMode = Partial<Record<`speed_${UserMode}`, number>>;

// one row per session; the three charts that share the session axis all read it
export type SessionRow = SpeedByMode & {
  date: string;
  // a share rather than the two counts, which mostly said how long the session ran. absent for
  // a session with no presses: a gap, where accuracyOf would answer 100 for nothing typed
  accuracy?: number;
  durability: number;
};

export const speedKey = (mode: UserMode) => `speed_${mode}` as const;

// a session with its keystrokes already summed — the shape both sides meet in
export interface Totals {
  start: number;
  end: number;
  hits: number;
  typos: number;
  mode: UserMode;
}

export interface Rows {
  characters: CharacterRow[];
  sessions: SessionRow[];
}

export interface Filter {
  mode?: UserMode;
  keyboard?: string;
  from?: Date;
  to?: Date;
}

// the order the speed chart assigns its series in, and it is fixed: a categorical colour follows
// the mode, not its rank, so a filter that hides one must not repaint the others
export const MODES: readonly UserMode[] = ['learn', 'practice', 'race'];

// the filter lives in the page's own query string, which is what lets the loader answer from it:
// the url is the request, so a filter change is a navigation and the rows come back with it. the
// dates go as epoch milliseconds because the day the visitor picked is a day in their own
// timezone, and a bare date would be read as utc
export const searchFrom = (filter: Filter): URLSearchParams => {
  const params = new URLSearchParams();

  if (filter.mode) {
    params.set('mode', filter.mode);
  }

  if (filter.keyboard) {
    params.set('keyboard', filter.keyboard);
  }

  if (filter.from) {
    params.set('from', String(filter.from.getTime()));
  }

  if (filter.to) {
    params.set('to', String(filter.to.getTime()));
  }

  return params;
};

// anything that is not a number is ignored rather than filtered on an Invalid Date, which
// compares false against everything and would silently answer an empty chart
const dateFrom = (raw: string | null) => {
  if (!raw || !/^\d+$/.test(raw)) {
    return undefined;
  }

  const date = new Date(Number(raw));

  return Number.isNaN(date.getTime()) ? undefined : date;
};

// the other direction, and the whole reason both live here: the loader reads what the page
// wrote, and a test can hold the two to each other rather than trusting them to agree
export const filterFrom = (params: URLSearchParams): Filter => ({
  mode: MODES.find(mode => mode === params.get('mode')),
  keyboard: params.get('keyboard') || undefined,
  from: dateFrom(params.get('from')),
  to: dateFrom(params.get('to')),
});

// how much of the date a label has to spell out to stay unambiguous over the range on screen.
// an open end of the filter is closed by the sessions themselves: spelling the year out on
// every label just because nobody picked a range made them too long to sit side by side.
// date-fns tokens: lowercase yyyy and dd
//
// the three spellings are per language, since the order is: english puts the month first and
// russian the day, and only the order differs — the month's name comes from the locale
const AXIS_FORMATS: Record<Locale, Record<'year' | 'day' | 'time', string>> = {
  en: { year: 'yyyy MMM dd, HH:mm', day: 'MMM dd, HH:mm', time: 'HH:mm' },
  ru: { year: 'd MMM yyyy, HH:mm', day: 'd MMM, HH:mm', time: 'HH:mm' },
  de: { year: 'd. MMM yyyy, HH:mm', day: 'd. MMM, HH:mm', time: 'HH:mm' },
};

export const dateFormatFor = ({ from, to }: Filter, starts: Date[], locale: Locale): string => {
  const formats = AXIS_FORMATS[locale];
  const times = starts.map(start => start.getTime());
  const first = from ?? (times.length ? new Date(Math.min(...times)) : undefined);
  const last = to ?? (times.length ? new Date(Math.max(...times)) : undefined);

  if (!first || !last || last.getFullYear() !== first.getFullYear()) {
    return formats.year;
  }

  // a bare day number says nothing on its own, so a range of days names the month too
  if (last.getMonth() !== first.getMonth() || last.getDate() !== first.getDate()) {
    return formats.day;
  }

  return formats.time;
};

// speed, accuracy and durability are arithmetic on the four fields above, which is why the
// server answers those four and stops there
export const toSessionRows = (
  totals: Totals[],
  dateFormat: string,
  locale: Locale,
): SessionRow[] => totals.map(
  ({ start, end, hits, typos, mode }) => {
    const row: SessionRow = {
      date: format(start, dateFormat, { locale: DATE_LOCALES[locale] }),
      durability: end - start,
    };

    if (hits + typos > 0) {
      row.accuracy = accuracyOf(hits, typos);
    }

    // words a minute, the same sum the typing screen does: a saved session's clock starts on
    // its first keystroke whichever mode it was typed in
    row[speedKey(mode)] = wpmOf(hits, (end - start) / 1000);

    return row;
  },
);

// how many presses a character needs before it is allowed onto either list. two hits and a miss
// reads as 67% accurate and says nothing — the same reason `MASTERY_SAMPLES` exists in the learn
// mode, at a lower bar because this is a report rather than a gate
const MIN_PRESSES = 10;

// how many of each list is worth showing. a list of everything is a chart in a worse form; the
// point of this panel is what to work on next
const KEYS_SHOWN = 5;

// the two unused columns finally read: `total_ms` and the confusion pairs. everything here is
// arithmetic over what postgres already summed, which is why it sits beside the chart maths and
// is tested the same way
export const keyRows = (characters: CharacterRow[], confusions: ConfusionRow[]): KeyRow[] => {
  // the rows arrive ordered by count, so the first pair for a character is its worst one
  const worst = new Map<string, ConfusionRow>();

  confusions.forEach(confusion => {
    if (!worst.has(confusion.expected)) {
      worst.set(confusion.expected, confusion);
    }
  });

  return characters
    .map(({
      character, hits, typos, totalMs,
    }) => {
      const presses = hits + typos;
      const confusion = worst.get(character);

      return {
        character,
        presses,
        typos,
        accuracy: presses ? hits / presses : 0,
        msPerPress: presses ? totalMs / presses : 0,
        ...(confusion && {
          confusedWith: { character: confusion.actual, count: confusion.count },
        }),
      };
    })
    .filter(row => row.presses >= MIN_PRESSES);
};

// least accurate first, and a character that has never been missed is not on the list at all —
// "100% accurate" is not something to drill
export const missedKeys = (rows: KeyRow[]): KeyRow[] => rows
  .filter(row => row.typos > 0)
  .sort((a, b) => a.accuracy - b.accuracy || b.typos - a.typos)
  .slice(0, KEYS_SHOWN);

// slowest first, over the characters that carry a timing at all. this is the list the two
// counters cannot produce: a key typed correctly every time and reached for last
export const slowestKeys = (rows: KeyRow[]): KeyRow[] => rows
  .filter(row => row.msPerPress > 0)
  .sort((a, b) => b.msPerPress - a.msPerPress)
  .slice(0, KEYS_SHOWN);

// what the loader answers: summed and filtered already, straight out of postgres. the two dates
// are Dates, which is what react-router's serialisation preserves them as — the string form is
// still accepted, since json is what a timestamp used to arrive as
export interface ServerSession {
  startedAt: Date | string;
  endedAt: Date | string;
  hits: number;
  typos: number;
  mode: UserMode;
}

export const serverRows = (
  { characters, sessions }: { characters: CharacterRow[]; sessions: ServerSession[] },
  dateFormat: string,
  locale: Locale,
): Rows => ({
  characters,
  sessions: toSessionRows(
    sessions.map(session => ({
      start: new Date(session.startedAt).getTime(),
      end: new Date(session.endedAt).getTime(),
      mode: session.mode,
      hits: session.hits,
      typos: session.typos,
    })),
    dateFormat,
    locale,
  ),
});

const MINUTE = 60 * 1000;

// the practice calendar: the current week and the eleven before it, a column each
export const CALENDAR_WEEKS = 12;

// two days more than the grid holds, because the grid starts at the visitor's midnight, which
// the server cannot know — and no zone is more than fourteen hours off utc
export const calendarSince = (now: Date) => (
  new Date(now.getTime() - (CALENDAR_WEEKS * 7 + 2) * 24 * 60 * MINUTE)
);

// minutes, at which a day goes a step darker: under ten, ten to thirty, thirty and more. three
// steps and an empty one are what four lightnesses of one hue keep apart
export const CALENDAR_STEPS = [10, 30] as const;

export type CalendarLevel = 0 | 1 | 2 | 3;

export const CALENDAR_LEVELS: readonly CalendarLevel[] = [0, 1, 2, 3];

export interface PracticeSlot {
  at: number;
  ms: number;
}

export interface CalendarDay {
  date: Date;
  ms: number;
  level: CalendarLevel;
  // later in the current week than today: drawn as nothing, not as a day without typing
  ahead: boolean;
}

const levelOf = (ms: number): CalendarLevel => {
  if (ms <= 0) {
    return 0;
  }

  if (ms < CALENDAR_STEPS[0] * MINUTE) {
    return 1;
  }

  return ms < CALENDAR_STEPS[1] * MINUTE ? 2 : 3;
};

// the slots folded into days of the zone this runs in, which in the browser is the visitor's.
// addDays rather than adding 24 hours, so a day the clocks change on is still one day
export const calendarWeeks = (
  slots: PracticeSlot[],
  today: Date,
  weekStartsOn: Day,
): CalendarDay[][] => {
  const byDay = new Map<number, number>();

  slots.forEach(({ at, ms }) => {
    const day = startOfDay(at).getTime();

    byDay.set(day, (byDay.get(day) ?? 0) + ms);
  });

  const first = startOfWeek(subWeeks(today, CALENDAR_WEEKS - 1), { weekStartsOn });
  const last = startOfDay(today).getTime();

  return Array.from({ length: CALENDAR_WEEKS }, (_week, week) => (
    Array.from({ length: 7 }, (_day, weekday) => {
      const date = addDays(first, week * 7 + weekday);
      const ms = byDay.get(date.getTime()) ?? 0;

      return { date, ms, level: levelOf(ms), ahead: date.getTime() > last };
    })
  ));
};

export const calendarTotals = (weeks: CalendarDay[][]) => {
  const days = weeks.flat().filter(day => day.ms > 0);

  return { days: days.length, ms: days.reduce((sum, day) => sum + day.ms, 0) };
};

export interface CalendarColumn {
  // whose name stands over the column
  month?: Date;
  // by weekday, and empty where the day is another month's or has not come yet
  days: (CalendarDay | undefined)[];
}

// the weeks as they are drawn, with the months apart: every month moves its days one column
// further, so a week with two months in it is two columns and each row has one empty cell between
// them. a month is named over its first day, and the first column after its own month — unless the
// next column has a name, which it would run into
export const calendarColumns = (weeks: CalendarDay[][]): CalendarColumn[] => {
  const first = weeks[0][0].date;
  const columns: CalendarColumn[] = [];

  weeks.forEach((week, index) => week.forEach((day, weekday) => {
    if (day.ahead) {
      return;
    }

    const column = index + differenceInCalendarMonths(day.date, first);

    while (columns.length <= column) {
      columns.push({ days: Array.from({ length: 7 }, () => undefined) });
    }

    columns[column].days[weekday] = day;

    if (day.date.getDate() === 1) {
      columns[column].month = day.date;
    }
  }));

  if (!columns[1]?.month) {
    columns[0].month = first;
  }

  return columns;
};
