// what the charts are drawn from, and the arithmetic that gets there. it is a module of its
// own rather than part of index.tsx because there are two ways in — postgres sums a signed-in
// visitor's sessions, and an anonymous visitor's only exist in localStorage, so the browser
// still sums those itself — and the two have to agree on what a filter means and on how a
// session row is derived. nothing here touches react or the dom, which is what lets the
// agreement be a test rather than a claim.

import _ from 'lodash';
import { format } from 'date-fns';

import type { Session, UserMode } from 'constants/defaultState';

export interface CharacterRow {
  character: string;
  hits: number;
  typos: number;
}

// speed carries one key per mode rather than a single number, because the three modes are not
// comparable: syllable drills are generated nonsense with an unnatural letter distribution,
// practice is real prose with punctuation and capitals, and the game is single falling words
// under a timer. One mixed series moves when the visitor changes mode rather than when their
// typing improves — which is a chart that looks sensible and lies.
//
// exactly one key is set per row, since a session has exactly one mode, and recharts leaves a
// gap for a key a row does not carry rather than drawing a zero. that is what a mode nobody
// typed in during that session should look like
export type SpeedByMode = Partial<Record<`speed_${UserMode}`, number>>;

// one row per session; the three charts that share the session axis all read it
export type SessionRow = SpeedByMode & {
  date: string;
  hits: number;
  typos: number;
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

const DAY = 24 * 60 * 60 * 1000;

// the order the speed chart assigns its series in, and it is fixed: a categorical colour follows
// the mode, not its rank, so a filter that hides one must not repaint the others
export const MODES: readonly UserMode[] = ['syllable', 'practice', 'game'];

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

// how much of the date a label has to spell out to stay unambiguous over the range asked
// for. date-fns tokens, not the dayjs ones this used to carry: lowercase yyyy and dd
export const dateFormatFor = ({ from, to }: Filter): string => {
  if (!from || !to) {
    return 'yyyy MMM dd, HH:mm';
  }

  if (to.getFullYear() - from.getFullYear() > 0) {
    return 'yyyy MMM dd, HH:mm';
  }

  if (to.getMonth() - from.getMonth() > 0) {
    return 'MMM dd, HH:mm';
  }

  if (to.getDate() - from.getDate() > 0) {
    return 'dd, HH:mm';
  }

  return 'HH:mm';
};

// speed and durability are arithmetic on the four fields above, which is why the server
// answers those four and stops there
export const toSessionRows = (totals: Totals[], dateFormat: string): SessionRow[] => totals.map(
  ({ start, end, hits, typos, mode }) => {
    const row: SessionRow = {
      date: format(start, dateFormat),
      hits,
      typos,
      durability: end - start,
    };

    row[speedKey(mode)] = hits / ((end - start) / (1000 * 60));

    return row;
  },
);

// the same comparisons server/queries/statistic.mts makes, and they have to stay the same:
// `from` is strictly greater and tests the start, while `to` tests the end against the end
// of that day, so picking one date for both includes everything typed on it
const matches = (filter: Filter) => (session: Session) => (
  (!filter.mode || session.mode === filter.mode)
  && (!filter.keyboard || session.keyboard === filter.keyboard)
  && (!filter.from || session.start > filter.from.getTime())
  && (!filter.to || session.end < filter.to.getTime() + DAY)
);

const sum = (presses: Session['presses'], key: 'hits' | 'typos') => (
  // absent means zero: a press only carries the count of a kind of touch that happened
  _.sumBy(presses, press => press[key] ?? 0)
);

// what postgres does with a `group by`, done here for a visitor without an account —
// their sessions never reach the database at all
export const localRows = (
  statistic: Session[],
  filter: Filter,
  dateFormat: string,
): Rows => {
  const filtered = statistic.filter(matches(filter));

  const characters = _(filtered)
    .flatMap('presses')
    .groupBy('character')
    .map((presses, character) => ({
      character,
      hits: sum(presses, 'hits'),
      typos: sum(presses, 'typos'),
    }))
    // like the query's `order by character`, so the axis reads the same either way
    .sortBy('character')
    .value();

  const totals = filtered.map(({ start, end, presses, mode }) => ({
    start,
    end,
    mode,
    hits: sum(presses, 'hits'),
    typos: sum(presses, 'typos'),
  }));

  return { characters, sessions: toSessionRows(totals, dateFormat) };
};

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
  ),
});
