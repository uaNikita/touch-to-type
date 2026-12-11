import { TREND_MIN_RUNS } from 'constants/metrics';
import type { RunMetrics, Trend } from 'constants/metrics';

import styles from './metrics.module.scss';

// what each figure on the stat block is made of, for the card over its tile. every one is the
// sum `metricsOf` actually did, written out with the visitor's own numbers, and the words under
// it are what a sum cannot say. the numbers in those words are the code's — five characters to a
// word, a pause charged MAX_PRESS_MS at most, the runs a trend is read from — so a change there
// is a sentence to change here and on /help, which says the same at length

export interface HintContext {
  // the run the tile reads out, or nothing before the first one
  run: RunMetrics | null;
  trend: Trend | null;
  // said in place of the arrow's sentence, when the run read out is one the arrow leaves out
  note?: string;
  // what one run is called in the mode reading it out
  unit: 'lesson' | 'passage';
}

// a figure and, under it, what the figure is. before the first run a figure is a dash, as it is
// on the tile, and the captions alone read as the formula
interface Term {
  figure?: string;
  caption: string;
}

type Part = Term | '−' | '÷' | '×' | '=' | '≈';

const Formula = ({ parts }: { parts: Part[] }) => (
  <span className={styles.formula}>
    {parts.map((part, index) => (typeof part === 'string'
      ? <span key={index} className={styles.operator}>{part}</span>
      : (
        <span key={index} className={styles.term}>
          <span className={styles.figure}>{part.figure ?? '–'}</span>
          <span className={styles.caption}>{part.caption}</span>
        </span>
      )))}
  </span>
);

// the figures in a sum are rounded, so it only says "equals" while the rounded ones still do
const equals = (exact: boolean) => (exact ? '=' : '≈');

const percent = (value: number) => `${value.toFixed(2)}%`;

// the same sentence under all three sums, since one arrow rule covers them
const ArrowNote = ({ trend, note, unit }: Pick<HintContext, 'trend' | 'note' | 'unit'>) => {
  if (note) {
    return <p className={styles.note}>{note}</p>;
  }

  return (
    <p className={styles.note}>
      {trend
        ? `The arrow compares your last ${trend.runs} ${unit}s with the ${trend.runs} before them.`
        : `After ${TREND_MIN_RUNS * 2} ${unit}s an arrow turns up: your latest ${TREND_MIN_RUNS} `
          + `against the ${TREND_MIN_RUNS} before them.`}
    </p>
  );
};

export const speedHint = ({
  run, trend, note, unit,
}: HintContext) => {
  // the key that started the clock took no time of its own — see `wpmOf`
  const timed = run && Math.max(0, run.landed - 1);
  // two places, because one is coarse enough to move the wpm it is meant to explain
  const seconds = run?.seconds.toFixed(2);
  const exact = !run || ((timed! / 5 / Number(seconds)) * 60).toFixed(1) === run.wpm.toFixed(1);

  return (
    <>
      <Formula
        parts={[
          { figure: timed?.toString(), caption: 'right keys − 1' },
          '÷',
          // a figure even before the first run, as the 60 is: the terms that never change
          { figure: '5', caption: 'per word' },
          '÷',
          { figure: seconds, caption: 'seconds' },
          '×',
          { figure: '60', caption: 'per minute' },
          equals(exact),
          { figure: run?.wpm.toFixed(1), caption: 'wpm' },
        ]}
      />
      <p className={styles.note}>
        Five keys make a word, spaces included. The clock starts on your first key, so that one
        took no time and is left out. Time away from the line, and anything past five seconds of
        a pause, doesn’t count either.
      </p>
      <ArrowNote trend={trend} note={note} unit={unit} />
    </>
  );
};

export const accuracyHint = ({
  run, trend, note, unit,
}: HintContext) => (
  <>
    <Formula
      parts={[
        { figure: run?.landed.toString(), caption: 'right' },
        '÷',
        { figure: run?.typed.toString(), caption: 'keys pressed' },
        '=',
        { figure: run ? percent(run.accuracy) : undefined, caption: 'accuracy' },
      ]}
    />
    <p className={styles.note}>
      Every key counts, spaces too, and every wrong one counts against you.
    </p>
    <ArrowNote trend={trend} note={note} unit={unit} />
  </>
);

export const scoreHint = ({
  run, trend, note, unit,
}: HintContext) => {
  const wpm = run?.wpm.toFixed(2);
  const accuracy = run?.accuracy.toFixed(2);
  const product = run && (run.words * Number(wpm) * Number(accuracy)) / 100;
  const exact = !run || Math.round(product!) === run.score;

  return (
    <>
      <Formula
        parts={[
          { figure: run?.words.toFixed(1), caption: 'right keys ÷ 5, two lines at most' },
          '×',
          { figure: wpm, caption: 'wpm' },
          '×',
          { figure: accuracy === undefined ? undefined : `${accuracy}%`, caption: 'accuracy' },
          equals(exact),
          { figure: run?.score.toString(), caption: 'score' },
        ]}
      />
      {/* scoreOf in constants/metrics.ts: 0.9 cubed is 0.73 and 0.8 cubed is 0.51 */}
      <p className={styles.note}>
        Accuracy counts three times, since the first two only count keys you got right: 90%
        accurate earns about three quarters of the points, 80% barely half. A longer lesson
        counts as two lines here, so the score compares from the first level to the last.
      </p>
      <ArrowNote trend={trend} note={note} unit={unit} />
    </>
  );
};

export const passagesHint = (
  <p className={styles.note}>
    Passages finished since you opened Practice. It only goes up, so it has no arrow.
  </p>
);
