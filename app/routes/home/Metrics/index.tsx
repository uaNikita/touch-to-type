import { useTranslation } from 'react-i18next';

import { useSelector } from 'store/react';
import Metrics from 'components/Metrics';
import type { MetricTile } from 'components/Metrics';
import {
  AccuracyHint, ScoreHint, SpeedHint, useFigures,
} from 'components/Metrics/hints';
import { trendOf } from 'constants/metrics';

// how the last lesson went, and which way the lessons have been going lately. it
// replaces the hits/typos pair the race reads out: those two numbers are the same fact twice —
// the accuracy here is what they were being read for.
//
// the score is a lesson's own figure and is honest here because every lesson is scored over two
// lines at most, however long it has grown (`lessonMetrics`); practice reports the same run
// without it, since a passage is anything from 100 to 200 characters and nothing caps it
const LearnMetrics = () => {
  const { t } = useTranslation();
  const { speed, formatSpeed, formatPercent } = useFigures();

  const { history, offRecord } = useSelector(({ learn }) => ({
    history: learn.history,
    offRecord: learn.offRecord,
  }));

  // a lesson the history leaves out is still the one just typed, so its figures are what the
  // tiles show — with no arrow, which is about the lessons that are recorded. the arrow's
  // sentence then says why instead
  const run = offRecord?.run ?? history.at(-1) ?? null;
  const trend = offRecord ? null : trendOf(history);
  const note = offRecord ? t('metrics.offRecord') : undefined;

  const hint = {
    run, trend, note, unit: 'lesson',
  } as const;

  const tiles: MetricTile[] = [
    {
      label: t('metrics.speed'),
      value: run && speed(run.wpm),
      trend: trend && speed(trend.wpm),
      format: formatSpeed,
      hint: <SpeedHint {...hint} />,
    },
    {
      label: t('metrics.accuracy'),
      value: run?.accuracy ?? null,
      trend: trend?.accuracy ?? null,
      format: formatPercent,
      hint: <AccuracyHint {...hint} />,
    },
    {
      label: t('metrics.score'),
      value: run?.score ?? null,
      trend: trend?.score ?? null,
      // a run's score is whole already, but its arrow is an average of them and is not
      format: value => String(Math.round(value)),
      hint: <ScoreHint {...hint} />,
    },
  ];

  return <Metrics tiles={tiles} />;
};

export default LearnMetrics;
