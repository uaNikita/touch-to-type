import { useMemo } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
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
import Filters from './Filters';
import {
  characterLabel,
  dateFormatFor,
  filterFrom,
  keyRows,
  missedKeys,
  MODES,
  searchFrom,
  serverRows,
  slowestKeys,
  speedKey,
} from './rows';

import { getSessionUserFromRequest } from '../../../server/controllers/api/authenticate.mts';
import {
  getCharacterRows,
  getConfusionRows,
  getSessionRows,
} from '../../../server/queries/statistic.mts';

import type { UserMode } from 'constants/defaultState';
import type { Filter, KeyRow } from './rows';
import type { Route } from './+types/index';

import styles from './statistic.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.statistic);

// the sums, straight out of postgres. this was a fetch in an effect against GET /api/statistic,
// which had to hold the answer beside the url it came from so that a slow one could not be drawn
// against a newer axis — a loader has no such race: the rows arrive with the navigation that
// asked for them, and the endpoint they came from is gone.
//
// null means there is no account, and the page says so rather than drawing anything. a session
// belongs to whoever typed it, and until there is somebody to file it under there is nothing to
// sum — the browser used to keep its own copy in localStorage, and no longer does
export const loader = async ({ request }: Route.LoaderArgs) => {
  const authUser = await getSessionUserFromRequest(request);

  if (!authUser) {
    return null;
  }

  const filter = filterFrom(new URL(request.url).searchParams);

  const [sessions, characters, confusions] = await Promise.all([
    getSessionRows(authUser.id, filter),
    getCharacterRows(authUser.id, filter),
    getConfusionRows(authUser.id, filter),
  ]);

  return { sessions, characters, confusions };
};

// carried over from the chartist stylesheet this replaced. hits against typos separate by
// only ΔE 7.3 under protanopia, which is allowed at that floor as long as something other
// than colour also tells them apart — that is what the legend is for. chartist drew none,
// so until now the pair was distinguishable by colour alone
const HITS = '#59922b';
const TYPOS = '#f05b4f';
const SINGLE = '#0544d3';

// the speed chart's three series, one per mode, in a fixed order — a colour follows the mode and
// not its rank, so filtering one out must not repaint the rest.
//
// these three were not chosen by eye. all three pairs were checked for colour-vision deficiency,
// and the worst of them separates by ΔE 18.6 under deuteranopia against a target of 8, with every
// fill clearing 3:1 against the surface. that is why it is blue/amber/cyan and not, say,
// blue/amber/purple — purple sits ΔE 1.5 from this blue under protanopia, indistinguishable.
// green and red are absent on purpose: they already mean hits and typos on the charts above.
//
// re-run the check before touching any of these values, and note the learn slot is the same
// blue the durability chart uses — the two never share a legend, so it cannot be read as one
// meaning, but the value has one source here
const MODE_SERIES: Record<UserMode, { label: string; fill: string }> = {
  learn: { label: 'Learn', fill: SINGLE },
  practice: { label: 'Practice', fill: '#d97706' },
  race: { label: 'Race', fill: '#0891b2' },
};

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

// the two columns `presses.total_ms` and `press_confusions` were recorded for and nothing drew
// until now. neither is a chart: the question they answer is "what should I work on next", and
// the answer is five characters and a number each rather than a shape over time.
//
// two orderings rather than one composite score, because a single "weakness" number would have
// to weigh a typo against a hesitation, and nothing here knows that exchange rate. a key missed
// often and a key reached for slowly are two different problems
const Keys = ({ title, empty, rows, children }: {
  title: string;
  empty: string;
  rows: KeyRow[];
  children: (row: KeyRow) => ReactNode;
}) => (
  <div>
    <h3 className={styles.title}>{title}</h3>

    {rows.length
      ? (
        <ol className={styles.keys}>
          {rows.map(row => (
            <li key={row.character} className={styles.key}>
              <span className={styles.cap}>{characterLabel(row.character)}</span>
              {children(row)}
            </li>
          ))}
        </ol>
      )
      : <p className={styles.noData}>{empty}</p>}
  </div>
);

const Chart = ({ children }: { children: ReactElement }) => (
  <div className={styles.chart}>
    <ResponsiveContainer width="100%" height="100%">
      {children}
    </ResponsiveContainer>
  </div>
);

// what a visitor without an account gets instead of the charts. the alternative was an empty
// axis and a "No data" that reads as a bug rather than as an invitation
const SignInRequired = () => (
  <section className={styles.signIn}>
    <h1 className={styles.signInTitle}>Your typing, over time</h1>
    <p>
      Sessions are kept with your account, so this is where they add up once you have one.
    </p>
    <p>
      <Link to="/authorization/sign-in">Sign in</Link>
      {' or '}
      <Link to="/authorization/sign-up">create an account</Link>
      .
    </p>
  </section>
);

const Charts = ({ data }: { data: NonNullable<Route.ComponentProps['loaderData']> }) => {
  const [searchParams, setSearchParams] = useSearchParams();

  const filter = useMemo(() => filterFrom(searchParams), [searchParams]);

  // already here: the rows arrive with the navigation that asked for them, so there is
  // nothing to wait on and no loader to draw
  const rows = useMemo(() => serverRows(data, dateFormatFor(filter)), [data, filter]);

  const keys = useMemo(() => keyRows(data.characters, data.confusions), [data]);

  // the filter is the url, so changing one is a navigation — which is what re-runs the loader
  const set = (key: keyof Filter) => (value?: string | Date) => setSearchParams(
    searchFrom({ ...filter, [key]: value || undefined } as Filter),
  );

  // RenderField reports (event, newValue); the day picker reports the day alone
  const setFromEvent = (key: keyof Filter) => (
    (event: unknown, value?: string) => set(key)(value)
  );

  const empty = !rows.characters.length;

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

      {empty && <p className={styles.noData}>No data</p>}

      <div className={chartsClassName}>
        {/* first on the page, because it is the one thing here that says what to do next
            rather than how it has been going */}
        <section className={styles.panel}>
          <Keys
            title="Missed most"
            empty="Nothing missed often enough to name."
            rows={missedKeys(keys)}
          >
            {row => (
              <>
                <span className={styles.reading}>{Math.round(row.accuracy * 100)}%</span>
                {row.confusedWith && (
                  <span className={styles.note}>
                    {characterLabel(row.confusedWith.character)} instead
                    {', '}
                    {row.confusedWith.count}×
                  </span>
                )}
              </>
            )}
          </Keys>

          <Keys
            title="Slowest to reach"
            empty="No timings in this range yet."
            rows={slowestKeys(keys)}
          >
            {row => (
              <>
                <span className={styles.reading}>{Math.round(row.msPerPress)} ms</span>
                <span className={styles.note}>{row.presses} presses</span>
              </>
            )}
          </Keys>
        </section>

        <h3 className={styles.title}>Hits and typos depend on characters</h3>
        <Chart>
          <BarChart data={rows.characters} barGap={2}>
            <CartesianGrid stroke={GRID} vertical={false} />
            {/* a space is a blank tick otherwise, which reads as a bar belonging to nothing */}
            <XAxis dataKey="character" tickFormatter={characterLabel} {...axis} />
            <YAxis allowDecimals={false} {...axis} />
            <Tooltip cursor={cursor} />
            <Legend />
            <Bar dataKey="hits" name="Hits" fill={HITS} radius={radius} />
            <Bar dataKey="typos" name="Typos" fill={TYPOS} radius={radius} />
          </BarChart>
        </Chart>

        <h3 className={styles.title}>Hits and typos depend on sessions</h3>
        <Chart>
          <BarChart data={rows.sessions} barGap={2}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="date" {...axis} />
            <YAxis allowDecimals={false} {...axis} />
            <Tooltip cursor={cursor} />
            <Legend />
            <Bar dataKey="hits" name="Hits" fill={HITS} radius={radius} />
            <Bar dataKey="typos" name="Typos" fill={TYPOS} radius={radius} />
          </BarChart>
        </Chart>

        {/* one series per mode, so a legend: three fills cannot tell themselves apart, and the
            heading can no longer name the series the way a single-series chart's does */}
        <h3 className={styles.title}>Speed depends on sessions</h3>
        <Chart>
          <BarChart data={rows.sessions} barGap={2}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="date" {...axis} />
            <YAxis allowDecimals={false} {...axis} />
            <Tooltip cursor={cursor} formatter={inTooltip(formatSpeed)} />
            <Legend />
            {MODES.map(mode => (
              <Bar
                key={mode}
                dataKey={speedKey(mode)}
                name={MODE_SERIES[mode].label}
                fill={MODE_SERIES[mode].fill}
                radius={radius}
              />
            ))}
          </BarChart>
        </Chart>

        {/* one series, so no legend — the heading names it. duration is a fact about the session
            rather than a rate, so unlike speed it is not distorted by mixing the modes */}
        <h3 className={styles.title}>Durability of sessions</h3>
        <Chart>
          <BarChart data={rows.sessions}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="date" {...axis} />
            <YAxis tickFormatter={formatDuration} {...axis} />
            <Tooltip cursor={cursor} formatter={inTooltip(formatDuration)} />
            <Bar dataKey="durability" name="Durability" fill={SINGLE} radius={radius} />
          </BarChart>
        </Chart>
      </div>
    </>
  );
};

const Block = ({ loaderData }: Route.ComponentProps) => (
  loaderData ? <Charts data={loaderData} /> : <SignInRequired />
);

export default Block;
