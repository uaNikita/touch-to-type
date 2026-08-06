import classNames from 'classnames';

import { useSelector } from 'store/react';
import type { LessonMetrics } from 'constants/learn';

import styles from './metrics.module.scss';

// how the last lesson went, and whether that is better or worse than the one before it. it
// replaces the hits/typos pair the other modes read out: those two numbers are the same fact
// twice — the accuracy below is what they were being read for.
//
// these are the *last finished* lesson's figures rather than a live reading, and that is the
// point of them: a lesson is the unit of work here, so it is the unit worth comparing. a live
// score would climb through the lesson and its delta would mean nothing until the end anyway.
interface Tile {
  key: keyof LessonMetrics;
  label: string;
  format: (value: number) => string;
}

const TILES: Tile[] = [
  { key: 'wpm', label: 'Speed, wpm', format: value => value.toFixed(1) },
  { key: 'accuracy', label: 'Accuracy', format: value => `${value.toFixed(2)}%` },
  { key: 'score', label: 'Score', format: value => String(value) },
];

// the arrow carries the direction and the colour only agrees with it, so nothing here is told
// apart by colour alone
const Delta = ({ value, format }: { value: number; format: (value: number) => string }) => {
  const rounded = format(Math.abs(value));

  // a change too small to show at the tile's own precision is not a change worth an arrow
  if (Number(rounded.replace(/[^\d.]/g, '')) === 0) {
    return null;
  }

  const up = value > 0;

  return (
    <span className={classNames(styles.delta, up ? styles.delta_up : styles.delta_down)}>
      {up ? '↑' : '↓'}
      {' '}
      {rounded}
    </span>
  );
};

const Metrics = () => {
  const { metrics, previous } = useSelector(({ learn }) => ({
    metrics: learn.metrics,
    previous: learn.previous,
  }));

  return (
    <dl className={styles.root}>
      {TILES.map(({ key, label, format }) => (
        <div key={key} className={styles.tile}>
          <dt className={styles.label}>{label}</dt>

          <dd className={styles.value}>
            {/* a dash until a lesson has been finished, the same way the other modes' speed
                reads one before the first keystroke */}
            {metrics ? format(metrics[key]) : '–'}

            {metrics && previous
              ? <Delta value={metrics[key] - previous[key]} format={format} />
              : null}
          </dd>
        </div>
      ))}
    </dl>
  );
};

export default Metrics;
