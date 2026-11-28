import { useSelector } from 'store/react';
import Metrics from 'components/Metrics';
import type { MetricTile } from 'components/Metrics';
import { accuracyHint, scoreHint, speedHint } from 'components/Metrics/hints';

// how the last lesson went, and whether that is better or worse than the one before it. it
// replaces the hits/typos pair the race reads out: those two numbers are the same fact twice —
// the accuracy here is what they were being read for.
//
// the score is a lesson's own figure and is honest here because every lesson is the same
// hundred characters; practice reports the same run without it, for exactly that reason
const TILES = [
  {
    key: 'wpm',
    label: 'Speed, wpm',
    format: (value: number) => value.toFixed(1),
    hint: speedHint,
  },
  {
    key: 'accuracy',
    label: 'Accuracy',
    format: (value: number) => `${value.toFixed(2)}%`,
    hint: accuracyHint,
  },
  {
    key: 'score',
    label: 'Score',
    format: (value: number) => String(value),
    hint: scoreHint,
  },
] as const;

const LearnMetrics = () => {
  const { metrics, previous } = useSelector(({ learn }) => ({
    metrics: learn.metrics,
    previous: learn.previous,
  }));

  const tiles: MetricTile[] = TILES.map(({
    key, label, format, hint,
  }) => ({
    label,
    format,
    hint: hint(metrics),
    value: metrics ? metrics[key] : null,
    previous: previous ? previous[key] : null,
  }));

  return <Metrics tiles={tiles} />;
};

export default LearnMetrics;
