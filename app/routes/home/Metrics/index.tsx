import { useTranslation } from 'react-i18next';

import { useSelector } from 'store/react';
import Metrics from 'components/Metrics';
import type { MetricTile } from 'components/Metrics';
import { ScoreHint, useRunTiles } from 'components/Metrics/hints';
import { trendOf } from 'constants/metrics';

// how the last lesson went, and which way the lessons have been going lately.
//
// the score is honest here because every lesson is scored over two lines at most, however long it
// has grown (`lessonMetrics`). practice reports the same run without it, since a passage is
// anything from 100 to 200 characters and nothing caps it
const LearnMetrics = () => {
  const { t } = useTranslation();

  const { history, offRecord } = useSelector(({ learn }) => ({
    history: learn.history,
    offRecord: learn.offRecord,
  }));

  // a lesson the history leaves out is still the one just typed, so its figures are what the
  // tiles show, with no arrow: that is about the lessons that are recorded, and its sentence
  // then says why there is none
  const run = offRecord?.run ?? history.at(-1) ?? null;
  const trend = offRecord ? null : trendOf(history);
  const note = offRecord ? t('metrics.offRecord') : undefined;

  const hint = {
    run, trend, note, unit: 'lesson',
  } as const;

  const tiles: MetricTile[] = [
    ...useRunTiles(hint),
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
