import { useSelector } from 'store/react';
import Metrics from 'components/Metrics';
import type { MetricTile } from 'components/Metrics';
import { accuracyHint, passagesHint, speedHint } from 'components/Metrics/hints';
import { trendOf } from 'constants/metrics';

// how the last passage went, read the same way Learn reads a lesson — the unit of work here is
// a whole passage, so that is what is worth a figure and a comparison.
//
// no score, and that is deliberate: a passage is anything from 100 to 200 characters, so the
// number would climb with the length of what the catalogue happened to hand over rather than
// with the typing. what takes its place is the count of passages this sitting has been through,
// which is the one thing on the row that is meant to only go up
const RATES = [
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
] as const;

const PracticeMetrics = () => {
  const { history, passages } = useSelector(({ practice }) => ({
    history: practice.history,
    passages: practice.passages,
  }));

  const run = history.at(-1) ?? null;
  const trend = trendOf(history);

  const tiles: MetricTile[] = [
    ...RATES.map(({
      key, label, format, hint,
    }) => ({
      label,
      format,
      hint: hint({ run, trend, unit: 'passage' }),
      value: run ? run[key] : null,
      trend: trend ? trend[key] : null,
    })),
    {
      label: 'Passages',
      value: passages,
      format: String,
      hint: passagesHint,
    },
  ];

  return <Metrics tiles={tiles} />;
};

export default PracticeMetrics;
