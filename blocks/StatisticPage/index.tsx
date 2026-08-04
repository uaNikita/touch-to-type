import { useMemo } from 'react';
import type { ReactElement } from 'react';
import { useSearchParams } from 'react-router';
import classNames from 'classnames';
import { format } from 'date-fns';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { copy, pageMeta } from 'constants/meta';
import { useSelector } from 'store/react';
import Loader from 'blocks/Loader';
import Filters from './Filters';
import {
  dateFormatFor, filterFrom, localRows, searchFrom, serverRows,
} from './rows';

import { getSessionUserFromRequest } from '../../server/controllers/api/authenticate.mts';
import { getCharacterRows, getSessionRows } from '../../server/queries/statistic.mts';

import type { Filter, Rows } from './rows';
import type { Route } from './+types/index';

import styles from './statistic.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.statistic);

// the sums, straight out of postgres. this was a fetch in an effect against GET /api/statistic,
// which had to hold the answer beside the url it came from so that a slow one could not be drawn
// against a newer axis — a loader has no such race: the rows arrive with the navigation that
// asked for them, and the endpoint they came from is gone.
//
// null for a visitor without an account, and that is not a failure: their sessions only ever
// existed in this browser's localStorage, so there is nothing to ask and the browser sums them
export const loader = async ({ request }: Route.LoaderArgs) => {
  const authUser = await getSessionUserFromRequest(request);

  if (!authUser) {
    return null;
  }

  const filter = filterFrom(new URL(request.url).searchParams);

  const [sessions, characters] = await Promise.all([
    getSessionRows(authUser.id, filter),
    getCharacterRows(authUser.id, filter),
  ]);

  return { sessions, characters };
};

// carried over from the chartist stylesheet this replaced. hits against typos separate by
// only ΔE 7.3 under protanopia, which is allowed at that floor as long as something other
// than colour also tells them apart — that is what the legend is for. chartist drew none,
// so until now the pair was distinguishable by colour alone
const HITS = '#59922b';
const TYPOS = '#f05b4f';
const SINGLE = '#0544d3';

// recessive on purpose, so the bars are what the eye lands on
const GRID = '#e6e6e6';
const INK = '#666';

const axis = {
  stroke: INK,
  fontSize: 12,
  tickLine: false,
};

const cursor = { fill: GRID, fillOpacity: 0.4 };

// rounded on the free end, square where it meets the baseline
const radius: [number, number, number, number] = [4, 4, 0, 0];

// the value is a duration in ms, read off the epoch as minutes and seconds
const formatDuration = (value: number) => format(value, 'm:ss');

const formatSpeed = (value: number) => `${Math.round(value)} chars/min`;

// a tooltip hands its formatter whatever the payload holds, which the types widen to
// string | number | array | undefined, so the number case has to be picked out
const inTooltip = (formatValue: (value: number) => string) => (value: unknown) => (
  typeof value === 'number' ? formatValue(value) : ''
);

const Chart = ({ children }: { children: ReactElement }) => (
  <div className={styles.chart}>
    <ResponsiveContainer width="100%" height="100%">
      {children}
    </ResponsiveContainer>
  </div>
);

const Block = ({ loaderData }: Route.ComponentProps) => {
  // only ever populated for a visitor without an account — the hydration payload stopped
  // carrying the history, which is what moved the summing to the database in the first place
  const statistic = useSelector(({ user }) => user.statistic);

  const [searchParams, setSearchParams] = useSearchParams();

  const filter = useMemo(() => filterFrom(searchParams), [searchParams]);

  // null until there is something to draw, which is what shows the loader. for a signed-in
  // visitor the rows are already here — the navigation waited for them
  const rows = useMemo((): Rows | null => {
    const dateFormat = dateFormatFor(filter);

    if (loaderData) {
      return serverRows(loaderData, dateFormat);
    }

    return statistic && localRows(statistic, filter, dateFormat);
  }, [loaderData, statistic, filter]);

  // the filter is the url, so changing one is a navigation — which is what re-runs the loader
  const set = (key: keyof Filter) => (value?: string | Date) => setSearchParams(
    searchFrom({ ...filter, [key]: value || undefined } as Filter),
  );

  // RenderField reports (event, newValue); the day picker reports the day alone
  const setFromEvent = (key: keyof Filter) => (
    (event: unknown, value?: string) => set(key)(value)
  );

  const empty = !rows?.characters.length;

  const chartsClassName = classNames({
    [styles.hide]: empty,
  });

  return (
    <>
      <Filters
        defaultValues={{
          mode: filter.mode ?? '',
          keyboard: filter.keyboard ?? '',
          from: filter.from ? format(filter.from, 'yyyy-MM-dd') : '',
          to: filter.to ? format(filter.to, 'yyyy-MM-dd') : '',
        }}
        onChangeMode={setFromEvent('mode')}
        onChangeKeyboard={setFromEvent('keyboard')}
        onChangeFrom={set('from')}
        onChangeTo={set('to')}
      />

      {rows && empty && <p className={styles['no-data']}>No data</p>}

      <div className={chartsClassName}>
        <h3 className={styles.title}>Hits and typos depend on characters</h3>
        <Chart>
          <BarChart data={rows?.characters} barGap={2}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="character" {...axis} />
            <YAxis allowDecimals={false} {...axis} />
            <Tooltip cursor={cursor} />
            <Legend />
            <Bar dataKey="hits" name="Hits" fill={HITS} radius={radius} />
            <Bar dataKey="typos" name="Typos" fill={TYPOS} radius={radius} />
          </BarChart>
        </Chart>

        <h3 className={styles.title}>Hits and typos depend on sessions</h3>
        <Chart>
          <BarChart data={rows?.sessions} barGap={2}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="date" {...axis} />
            <YAxis allowDecimals={false} {...axis} />
            <Tooltip cursor={cursor} />
            <Legend />
            <Bar dataKey="hits" name="Hits" fill={HITS} radius={radius} />
            <Bar dataKey="typos" name="Typos" fill={TYPOS} radius={radius} />
          </BarChart>
        </Chart>

        {/* one series each below, so no legend — the heading already names it */}
        <h3 className={styles.title}>Speed depends on sessions</h3>
        <Chart>
          <BarChart data={rows?.sessions}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="date" {...axis} />
            <YAxis allowDecimals={false} {...axis} />
            <Tooltip cursor={cursor} formatter={inTooltip(formatSpeed)} />
            <Bar dataKey="speed" name="Speed" fill={SINGLE} radius={radius} />
          </BarChart>
        </Chart>

        <h3 className={styles.title}>Durability of sessions</h3>
        <Chart>
          <BarChart data={rows?.sessions}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="date" {...axis} />
            <YAxis tickFormatter={formatDuration} {...axis} />
            <Tooltip cursor={cursor} formatter={inTooltip(formatDuration)} />
            <Bar dataKey="durability" name="Durability" fill={SINGLE} radius={radius} />
          </BarChart>
        </Chart>
      </div>

      {!rows && <Loader className={styles.loader} size="30" />}
    </>
  );
};

export default Block;
