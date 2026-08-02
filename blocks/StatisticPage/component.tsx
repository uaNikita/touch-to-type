import { useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import classNames from 'classnames';
import _ from 'lodash';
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

import { useSelector } from 'ReduxUtils/react';
import Loader from 'Blocks/Loader/component';
import Filters from './Filters/component';

import styles from './statistic.module.scss';

type Press = {
  character: string;
  hits?: number;
  typos?: number;
};

type Session = {
  mode: string;
  keyboard: string;
  start: number;
  end: number;
  presses: Press[];
};

type CharacterRow = {
  character: string;
  hits: number;
  typos: number;
};

type SessionRow = {
  date: string;
  hits: number;
  typos: number;
  speed: number;
  durability: number;
};

type Filter = {
  mode?: string;
  keyboard?: string;
  from?: Date;
  to?: Date;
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

const Block = () => {
  // the store is still javascript, so the selector says what this page needs of it
  // rather than reaching for a store-wide type that does not exist yet
  const statistic = useSelector(
    ({ user }: { user: { statistic: Session[] | null } }) => user.statistic,
  );

  const [filter, setFilter] = useState<Filter>({});

  const { characters, sessions } = useMemo(() => {
    const filtered = _(statistic)
      .filter(s => {
        let mode = true;
        if (filter.mode) {
          mode = s.mode === filter.mode;
        }

        let keyboard = true;
        if (filter.keyboard) {
          keyboard = s.keyboard === filter.keyboard;
        }

        let from = true;
        if (filter.from && filter.from.getTime) {
          from = s.start > filter.from.getTime();
        }

        let to = true;
        if (filter.to && filter.to.getTime) {
          const day = 24 * 60 * 60 * 1000;

          to = s.end < (filter.to.getTime() + day);
        }

        return mode && keyboard && from && to;
      });

    // date-fns tokens, not the dayjs ones this used to carry: lowercase yyyy and dd
    let dateFormat = 'yyyy MMM dd, HH:mm';

    if (filter.from && filter.to) {
      dateFormat = 'HH:mm';

      if (filter.to.getFullYear() - filter.from.getFullYear() > 0) {
        dateFormat = 'yyyy MMM dd, HH:mm';
      }
      else if (filter.to.getMonth() - filter.from.getMonth() > 0) {
        dateFormat = 'MMM dd, HH:mm';
      }
      else if (filter.to.getDate() - filter.from.getDate() > 0) {
        dateFormat = 'dd, HH:mm';
      }
    }

    // three of the four charts share the session axis, so one row feeds all three
    const sessionRows: SessionRow[] = [];
    const characterRows: CharacterRow[] = [];

    filtered
      .map(({ start, end, presses }) => {
        const totalMinutes = (end - start) / (1000 * 60);
        const totalHits = _.sumBy(presses, 'hits');

        sessionRows.push({
          date: format(start, dateFormat),
          hits: totalHits,
          typos: _.sumBy(presses, 'typos'),
          speed: totalHits / totalMinutes,
          durability: end - start,
        });

        return presses;
      })
      .flatten()
      .each(({ character, hits = 0, typos = 0 }) => {
        const row = _.find(characterRows, { character });

        if (row) {
          row.hits += hits;
          row.typos += typos;
        }
        else {
          characterRows.push({ character, hits, typos });
        }
      });

    return { characters: characterRows, sessions: sessionRows };
  }, [statistic, filter]);

  const set = (key: keyof Filter) => (value?: string | Date) => setFilter(
    current => ({ ...current, [key]: value || undefined }),
  );

  // RenderField reports (event, newValue); the day picker reports the day alone
  const setFromEvent = (key: keyof Filter) => (
    (event: unknown, value?: string) => set(key)(value)
  );

  const empty = !characters.length;

  const chartsClassName = classNames({
    [styles.hide]: !statistic || empty,
  });

  return (
    <>
      <Filters
        onChangeMode={setFromEvent('mode')}
        onChangeKeyboard={setFromEvent('keyboard')}
        onChangeFrom={set('from')}
        onChangeTo={set('to')}
      />

      {statistic && empty && <p className={styles['no-data']}>No data</p>}

      <div className={chartsClassName}>
        <h3 className={styles.title}>Hits and typos depend on characters</h3>
        <Chart>
          <BarChart data={characters} barGap={2}>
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
          <BarChart data={sessions} barGap={2}>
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
          <BarChart data={sessions}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="date" {...axis} />
            <YAxis allowDecimals={false} {...axis} />
            <Tooltip cursor={cursor} formatter={inTooltip(formatSpeed)} />
            <Bar dataKey="speed" name="Speed" fill={SINGLE} radius={radius} />
          </BarChart>
        </Chart>

        <h3 className={styles.title}>Durability of sessions</h3>
        <Chart>
          <BarChart data={sessions}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="date" {...axis} />
            <YAxis tickFormatter={formatDuration} {...axis} />
            <Tooltip cursor={cursor} formatter={inTooltip(formatDuration)} />
            <Bar dataKey="durability" name="Durability" fill={SINGLE} radius={radius} />
          </BarChart>
        </Chart>
      </div>

      {!statistic && <Loader className={styles.loader} size="30" />}
    </>
  );
};

export default Block;
