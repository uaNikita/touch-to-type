import { useSelector } from 'store/react';
import Metrics from 'components/Metrics';
import type { MetricTile } from 'components/Metrics';
import { accuracyHint, scoreHint, speedHint } from 'components/Metrics/hints';
import { trendOf } from 'constants/metrics';
import { LESSON_KINDS } from 'constants/lessonKinds';
import type { LessonKind } from 'constants/lessonKinds';

// how the last lesson went, and which way the lessons have been going lately. it
// replaces the hits/typos pair the race reads out: those two numbers are the same fact twice —
// the accuracy here is what they were being read for.
//
// the score is a lesson's own figure and is honest here because every lesson is scored over two
// lines at most, however long it has grown (`lessonMetrics`); practice reports the same run
// without it, since a passage is anything from 100 to 200 characters and nothing caps it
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

// what the arrow's sentence says instead when the lesson read out is one the arrow leaves out
const offRecordNote = (kind: LessonKind) => (
  `A ${LESSON_KINDS[kind].name.toLowerCase()} lesson stays out of the arrow and your statistics, `
  + 'because a drill flatters speed. The arrow is back after your next lesson of words.'
);

const LearnMetrics = () => {
  const { history, offRecord } = useSelector(({ learn }) => ({
    history: learn.history,
    offRecord: learn.offRecord,
  }));

  // a lesson the history leaves out is still the one just typed, so its figures are what the
  // tiles show — with no arrow, which is about the lessons that are recorded
  const run = offRecord?.run ?? history.at(-1) ?? null;
  const trend = offRecord ? null : trendOf(history);
  const note = offRecord ? offRecordNote(offRecord.kind) : undefined;

  const tiles: MetricTile[] = TILES.map(({
    key, label, format, hint,
  }) => ({
    label,
    format,
    hint: hint({
      run, trend, note, unit: 'lesson',
    }),
    value: run ? run[key] : null,
    trend: trend ? trend[key] : null,
  }));

  return <Metrics tiles={tiles} />;
};

export default LearnMetrics;
