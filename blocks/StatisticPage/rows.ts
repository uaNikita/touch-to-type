// what the charts are drawn from, and the arithmetic that gets there. it is a module of its
// own rather than part of index.tsx because there are two ways in — postgres sums a signed-in
// visitor's sessions, and an anonymous visitor's only exist in localStorage, so the browser
// still sums those itself — and the two have to agree on what a filter means and on how a
// session row is derived. nothing here touches react or the dom, which is what lets the
// agreement be a test rather than a claim.

import _ from 'lodash';
import { format } from 'date-fns';

import type { Session, UserMode } from 'constants/defaultState';
import type { StatisticResponse } from 'store/types';

export interface CharacterRow {
  character: string;
  hits: number;
  typos: number;
}

// one row per session; the three charts that share the session axis all read it
export interface SessionRow {
  date: string;
  hits: number;
  typos: number;
  speed: number;
  durability: number;
}

// a session with its keystrokes already summed — the shape both sides meet in
export interface Totals {
  start: number;
  end: number;
  hits: number;
  typos: number;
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

// the filter as GET /api/statistic reads it. the dates go as epoch milliseconds because the
// day the visitor picked is a day in their own timezone, and a bare date would be read as
// utc — the controller accepts either form
export const queryFrom = (filter: Filter): string => {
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

  const search = params.toString();

  return search ? `/api/statistic?${search}` : '/api/statistic';
};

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
  ({ start, end, hits, typos }) => ({
    date: format(start, dateFormat),
    hits,
    typos,
    speed: hits / ((end - start) / (1000 * 60)),
    durability: end - start,
  }),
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

  const totals = filtered.map(({ start, end, presses }) => ({
    start,
    end,
    hits: sum(presses, 'hits'),
    typos: sum(presses, 'typos'),
  }));

  return { characters, sessions: toSessionRows(totals, dateFormat) };
};

// the response, which arrives summed and filtered already — the two dates as iso strings,
// because that is what json does with a timestamp
export const serverRows = (
  { characters, sessions }: StatisticResponse,
  dateFormat: string,
): Rows => ({
  characters,
  sessions: toSessionRows(
    sessions.map(session => ({
      start: new Date(session.startedAt).getTime(),
      end: new Date(session.endedAt).getTime(),
      hits: session.hits,
      typos: session.typos,
    })),
    dateFormat,
  ),
});
