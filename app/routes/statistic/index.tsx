import { useMemo } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import classNames from 'classnames';
import { format } from 'date-fns';
import type { TFunction } from 'i18next';
import { Trans, useTranslation } from 'react-i18next';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import Link from 'components/Link';
import { useLocale } from 'components/useLocale';
import { useFigures } from 'components/Metrics/hints';
import { pageMeta } from 'constants/meta';
import Calendar from './Calendar';
import Filters from './Filters';
import {
  calendarSince,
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
import useChartColours from './useChartColours';

import { getSessionUserFromRequest } from '../../../server/controllers/api/authenticate.mts';
import {
  getCharacterRows,
  getConfusionRows,
  getPracticeSlots,
  getSessionRows,
} from '../../../server/queries/statistic.mts';

import type { UserMode } from 'constants/defaultState';
import type { Filter, KeyRow, SessionRow } from './rows';
import type { ChartColours } from './useChartColours';
import type { Route } from './+types/index';

import styles from './statistic.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, 'statistic');

// the sums, straight out of postgres. a loader rather than a fetch in an effect, which would
// have to guard against a slow answer being drawn against a newer axis: the rows arrive with the
// navigation that asked for them.
//
// null means there is no account, and the page says so rather than drawing anything. a session
// belongs to whoever typed it, and until there is somebody to file it under there is nothing to
// sum
export const loader = async ({ request }: Route.LoaderArgs) => {
  const authUser = await getSessionUserFromRequest(request);

  if (!authUser) {
    return null;
  }

  const filter = filterFrom(new URL(request.url).searchParams);

  // the calendar is the one part the filter leaves alone: it is the last twelve weeks of
  // everything, which is why it is drawn above the filter rather than under it
  const [sessions, characters, confusions, practice] = await Promise.all([
    getSessionRows(authUser.id, filter),
    getCharacterRows(authUser.id, filter),
    getConfusionRows(authUser.id, filter),
    getPracticeSlots(authUser.id, calendarSince(new Date())),
  ]);

  return { sessions, characters, confusions, practice };
};

// the speed chart's three series, one per mode, in a fixed order — a colour follows the mode
// and not its rank, so filtering one out must not repaint the rest. the fills themselves are
// tokens in _tokens.scss, where both themes' values and the colour-vision check behind them are
// written down; the learn slot is the same one the durability chart uses, and the two never
// share a legend, so it cannot be read as one meaning
const MODE_SERIES: Record<UserMode, keyof ChartColours> = {
  learn: 'learn',
  practice: 'practice',
  race: 'race',
};

// thin and square, the way chartist drew them — a wide block of the same fill reads much
// louder. a cap rather than a fixed width, so a crowded axis can still narrow them
const BAR_WIDTH = 10;

// a duration in ms, as minutes and seconds. not date-fns' `format`, which reads its argument as
// a moment in the local zone: that put half an hour on every bar in India and wrapped at the hour
const formatDuration = (value: number) => {
  const seconds = Math.round(value / 1000);

  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

const formatAccuracy = (value: number) => `${Math.round(value)}%`;

// accuracy lives in the nineties, and an axis from zero draws every session as the same flat
// line along the top — so it starts at the ten below the worst session
const accuracyFloor = (lowest: number) => Math.max(0, Math.floor(lowest / 10) * 10);

// the lines over sessions, drawn the way chartist drew them: smoothed, with a dot on every
// session. a row carries the speed of its own mode only, so connectNulls is what joins one
// mode's sessions across the others' — and the dot is all a mode typed once gets
const lineOf = (stroke: string) => ({
  type: 'monotone' as const,
  stroke,
  strokeWidth: 3,
  dot: { r: 4, fill: stroke, strokeWidth: 0 },
  connectNulls: true,
});

// a line's first and last dots would sit on the axis edges otherwise
const linePadding = { left: 16, right: 16 };

// a tooltip hands its formatter whatever the payload holds, which the types widen to
// string | number | array | undefined, so the number case has to be picked out
const inTooltip = (formatValue: (value: number) => string) => (value: unknown) => (
  typeof value === 'number' ? formatValue(value) : ''
);

// what a character is called where it has to be read rather than typed. a space on an axis or in
// a list is a gap the eye reads as a missing row
const labelOf = (t: TFunction) => (character: string) => {
  if (character === ' ') {
    return t('statistic.space');
  }

  if (character === '\n') {
    return t('statistic.enter');
  }

  return character;
};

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
}) => {
  const { t } = useTranslation();
  const label = labelOf(t);

  return (
    <div>
      <h3 className={styles.title}>{title}</h3>

      {rows.length
        ? (
          <ol className={styles.keys}>
            {rows.map(row => (
              <li key={row.character} className={styles.key}>
                <span className={styles.cap}>{label(row.character)}</span>
                {children(row)}
              </li>
            ))}
          </ol>
        )
        : <p className={styles.noData}>{empty}</p>}
    </div>
  );
};

const Chart = ({ children }: { children: ReactElement }) => (
  <div className={styles.chart}>
    <ResponsiveContainer width="100%" height="100%">
      {children}
    </ResponsiveContainer>
  </div>
);

// what a visitor without an account gets instead of the charts. the alternative was an empty
// axis and a "No data" that reads as a bug rather than as an invitation
const SignInRequired = () => {
  const { t } = useTranslation();

  return (
    <section className={styles.signIn}>
      <h1 className={styles.signInTitle}>{t('statistic.title')}</h1>
      <p>{t('statistic.signIn')}</p>
      <p>
        <Trans
          i18nKey="statistic.signInLinks"
          components={{
            signIn: <Link to="/authorization/sign-in" />,
            signUp: <Link to="/authorization/sign-up" />,
          }}
        />
      </p>
    </section>
  );
};

const Charts = ({ data }: { data: NonNullable<Route.ComponentProps['loaderData']> }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { t } = useTranslation();
  const locale = useLocale();
  const label = labelOf(t);

  // the rows carry words per minute, and a visitor who reads characters gets them as those
  const { unit, speed, formatSpeed } = useFigures();
  const speedOf = (mode: UserMode) => (row: SessionRow) => {
    const wpm = row[speedKey(mode)];

    return wpm === undefined ? undefined : speed(wpm);
  };

  const colours = useChartColours();

  // the axis labels and the hairline behind the bars, recessive on purpose so the bars are what
  // the eye lands on
  const axis = { stroke: colours.axis, fontSize: 12, tickLine: false };
  const cursor = { fill: colours.grid, fillOpacity: 0.4 };
  const lineCursor = { stroke: colours.grid };
  // recharts drops a date label only once it would touch the next, so by default they end up
  // five pixels apart and run together
  const dateAxis = { dataKey: 'date', minTickGap: 24, ...axis };

  const filter = useMemo(() => filterFrom(searchParams), [searchParams]);

  // already here: the rows arrive with the navigation that asked for them, so there is
  // nothing to wait on and no loader to draw
  const rows = useMemo(() => serverRows(
    data,
    dateFormatFor(filter, data.sessions.map(session => new Date(session.startedAt)), locale),
    locale,
  ), [data, filter, locale]);

  const keys = useMemo(() => keyRows(data.characters, data.confusions), [data]);

  // the filter is the url, so changing one is a navigation — which is what re-runs the loader.
  // it replaces the entry rather than adding one: a date typed by hand was a step back per
  // character, and Back moved the charts under four fields that kept what they said
  const set = (key: keyof Filter) => (value?: string | Date) => setSearchParams(
    searchFrom({ ...filter, [key]: value || undefined } as Filter),
    { replace: true },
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
      {/* the same name the signed-out half of this page carries. it is the page's only <h1>,
          and without it the charts below were a run of <h3>s under no heading at all */}
      <h1 className={styles.pageTitle}>{t('statistic.title')}</h1>

      <Calendar slots={data.practice} />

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

      {empty && <p className={styles.noData}>{t('statistic.noData')}</p>}

      <div className={chartsClassName}>
        {/* first of what the filter shapes, because it is the one thing here that says what to
            do next rather than how it has been going */}
        <section className={styles.panel}>
          <Keys
            title={t('statistic.missed.title')}
            empty={t('statistic.missed.empty')}
            rows={missedKeys(keys)}
          >
            {row => (
              <>
                <span className={styles.reading}>{Math.round(row.accuracy * 100)}%</span>
                {row.confusedWith && (
                  <span className={styles.note}>
                    {t('statistic.missed.instead', {
                      character: label(row.confusedWith.character),
                      count: row.confusedWith.count,
                    })}
                  </span>
                )}
              </>
            )}
          </Keys>

          <Keys
            title={t('statistic.slowest.title')}
            empty={t('statistic.slowest.empty')}
            rows={slowestKeys(keys)}
          >
            {row => (
              <>
                <span className={styles.reading}>
                  {t('statistic.slowest.ms', { value: Math.round(row.msPerPress) })}
                </span>
                <span className={styles.note}>
                  {t('statistic.slowest.presses', { count: row.presses })}
                </span>
              </>
            )}
          </Keys>
        </section>

        {/* stacked, so a bar is every press of the character and its red top is the share
            missed — side by side, the most-typed letter looked like the worst one */}
        <h3 className={styles.title}>{t('statistic.characters.title')}</h3>
        <Chart>
          <BarChart data={rows.characters} maxBarSize={BAR_WIDTH}>
            <CartesianGrid stroke={colours.grid} vertical={false} />
            {/* a space is a blank tick otherwise, which reads as a bar belonging to nothing */}
            <XAxis dataKey="character" tickFormatter={label} {...axis} />
            <YAxis allowDecimals={false} {...axis} />
            <Tooltip cursor={cursor} />
            <Legend />
            <Bar
              dataKey="hits"
              name={t('statistic.characters.hits')}
              stackId="presses"
              fill={colours.hits}
            />
            <Bar
              dataKey="typos"
              name={t('statistic.characters.typos')}
              stackId="presses"
              fill={colours.typos}
            />
          </BarChart>
        </Chart>

        {/* one series, so no legend — the heading names it */}
        <h3 className={styles.title}>{t('statistic.accuracy.title')}</h3>
        <Chart>
          <LineChart data={rows.sessions}>
            <CartesianGrid stroke={colours.grid} vertical={false} />
            <XAxis padding={linePadding} {...dateAxis} />
            <YAxis
              domain={[accuracyFloor, 100]}
              tickFormatter={formatAccuracy}
              allowDecimals={false}
              {...axis}
            />
            <Tooltip cursor={lineCursor} formatter={inTooltip(formatAccuracy)} />
            <Line
              dataKey="accuracy"
              name={t('statistic.accuracy.series')}
              {...lineOf(colours.hits)}
            />
          </LineChart>
        </Chart>

        {/* one series per mode, so a legend: three lines cannot tell themselves apart, and the
            heading can no longer name the series the way a single-series chart's does */}
        <h3 className={styles.title}>{t(`statistic.speed.title.${unit}`)}</h3>
        <Chart>
          <LineChart data={rows.sessions}>
            <CartesianGrid stroke={colours.grid} vertical={false} />
            <XAxis padding={linePadding} {...dateAxis} />
            <YAxis allowDecimals={false} {...axis} />
            <Tooltip
              cursor={lineCursor}
              formatter={inTooltip(value => `${formatSpeed(value)} ${t(`units.${unit}`)}`)}
            />
            <Legend />
            {MODES.map(mode => (
              <Line
                key={mode}
                dataKey={speedOf(mode)}
                name={t(`nav.${mode}`)}
                {...lineOf(colours[MODE_SERIES[mode]])}
              />
            ))}
          </LineChart>
        </Chart>

        {/* one series, so no legend — the heading names it. duration is a fact about the session
            rather than a rate, so unlike speed it is not distorted by mixing the modes */}
        <h3 className={styles.title}>{t('statistic.duration.title')}</h3>
        <Chart>
          <BarChart data={rows.sessions} maxBarSize={BAR_WIDTH}>
            <CartesianGrid stroke={colours.grid} vertical={false} />
            <XAxis {...dateAxis} />
            <YAxis tickFormatter={formatDuration} {...axis} />
            <Tooltip cursor={cursor} formatter={inTooltip(formatDuration)} />
            <Bar
              dataKey="durability"
              name={t('statistic.duration.series')}
              fill={colours.learn}
            />
          </BarChart>
        </Chart>
      </div>
    </>
  );
};

const Statistic = ({ loaderData }: Route.ComponentProps) => (
  loaderData ? <Charts data={loaderData} /> : <SignInRequired />
);

export default Statistic;
