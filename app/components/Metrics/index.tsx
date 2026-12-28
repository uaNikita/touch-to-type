import classNames from 'classnames';
import type { ReactNode } from 'react';

import styles from './metrics.module.scss';

// the design's stat block, and what the modes that measure a *run* read out instead of the
// hits/speed/typos trio: a small uppercase label over a large tabular figure, with an arrow for
// which way it has been going lately (`trendOf`). Learn reports a lesson and Practice a passage,
// which is why the tiles are the caller's and only the drawing is here.
//
// these are the last *finished* run's figures rather than a live reading, and that is the point
// of them: a run is the unit of work, so it is the unit worth comparing. a live score would
// climb through the run and its delta would mean nothing until the end anyway.
export interface MetricTile {
  label: string;
  // null until there has been a run to report, which the tile draws as a dash
  value: number | null;
  // how far the latest runs moved this figure against the ones before them, or nothing — too few
  // runs yet, or a figure like a count of passages, which only goes one way
  trend?: number | null;
  format: (value: number) => string;
  // how the figure is worked out, on a card over the tile while the pointer is on it — see
  // ./hints.tsx
  hint?: ReactNode;
}

interface MetricsProps {
  tiles: MetricTile[];
}

// the arrow carries the direction and the colour only agrees with it, so nothing here is told
// apart by colour alone
const Delta = ({ value, format }: { value: number; format: (value: number) => string }) => {
  const rounded = format(Math.abs(value));

  // a change too small to show at the tile's own precision is not a change worth an arrow
  // — read as its digits alone, since the decimal mark is the locale's
  if (Number(rounded.replace(/\D/g, '')) === 0) {
    return null;
  }

  const up = value > 0;

  return (
    <span className={classNames(styles.delta, up ? styles.up : styles.down)}>
      {up ? '↑' : '↓'}
      {' '}
      {rounded}
    </span>
  );
};

const Metrics = ({ tiles }: MetricsProps) => (
  <dl className={styles.root} data-tour="figures">
    {tiles.map(({
      label, value, trend, format, hint,
    }) => (
      <div key={label} className={classNames(styles.tile, hint !== undefined && styles.hinted)}>
        <dt className={styles.label}>{label}</dt>

        <dd className={styles.value}>
          {value === null ? '–' : format(value)}

          {value !== null && trend !== null && trend !== undefined
            ? <Delta value={trend} format={format} />
            : null}
        </dd>

        {/* a second description of the same term, so a screen reader reads it after the figure */}
        {hint !== undefined && <dd className={styles.hint}>{hint}</dd>}
      </div>
    ))}
  </dl>
);

export default Metrics;
