import { useSelector } from 'store/react';
import Metrics from 'components/Metrics';
import type { MetricTile } from 'components/Metrics';
import { accuracyHint, scoreHint, speedHint } from 'components/Metrics/hints';
import { trendOf } from 'constants/metrics';

// how the last lesson went, and which way the lessons have been going lately. it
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
    // a run's score is whole already, but its arrow is an average of them and is not
    format: (value: number) => String(Math.round(value)),
    hint: scoreHint,
  },
] as const;

const LearnMetrics = () => {
  const history = useSelector(({ learn }) => learn.history);

  const run = history.at(-1) ?? null;
  const trend = trendOf(history);

  const tiles: MetricTile[] = TILES.map(({
    key, label, format, hint,
  }) => ({
    label,
    format,
    hint: hint({ run, trend, unit: 'lesson' }),
    value: run ? run[key] : null,
    trend: trend ? trend[key] : null,
  }));

  return <Metrics tiles={tiles} />;
};

export default LearnMetrics;
