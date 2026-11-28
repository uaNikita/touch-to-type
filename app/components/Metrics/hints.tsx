import type { RunMetrics } from 'constants/metrics';

import styles from './metrics.module.scss';

// what each figure on the stat block is made of, for the card over its tile. every one is the
// sum `metricsOf` actually did, written out with the visitor's own numbers, and the words under
// it are what a sum cannot say. the numbers in those words are the code's — five characters to a
// word, a pause charged MAX_PRESS_MS at most — so a change there is a sentence to change here
// and on /help, which says the same at length

// a figure and, under it, what the figure is. before the first run a figure is a dash, as it is
// on the tile, and the captions alone read as the formula
interface Term {
  figure?: string;
  caption: string;
}

type Part = Term | '÷' | '×' | '=' | '≈';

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

export const speedHint = (run: RunMetrics | null) => {
  // two places, because one is coarse enough to move the wpm it is meant to explain
  const seconds = run?.seconds.toFixed(2);

  return (
    <>
      <Formula
        parts={[
          { figure: run?.landed.toString(), caption: 'right keys' },
          '÷',
          // a figure even before the first run, as the 60 is: the terms that never change
          { figure: '5', caption: 'per word' },
          '÷',
          { figure: seconds, caption: 'seconds' },
          '×',
          { figure: '60', caption: 'per minute' },
          equals(!run || ((run.words / Number(seconds)) * 60).toFixed(1) === run.wpm.toFixed(1)),
          { figure: run?.wpm.toFixed(1), caption: 'wpm' },
        ]}
      />
      <p className={styles.note}>
        Five keys make a word, spaces included — the way every typing test counts. Time away
        from the line and anything past five seconds of a pause are left out.
      </p>
    </>
  );
};

export const accuracyHint = (run: RunMetrics | null) => (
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
  </>
);

export const scoreHint = (run: RunMetrics | null) => {
  const wpm = run?.wpm.toFixed(2);
  const accuracy = run?.accuracy.toFixed(2);
  const product = run && (run.words * Number(wpm) * Number(accuracy)) / 100;
  const exact = !run || Math.round(product!) === run.score;

  return (
    <>
      <Formula
        parts={[
          { figure: run?.words.toFixed(1), caption: 'right keys ÷ 5' },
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
        accurate earns about three quarters of the points, 80% barely half.
      </p>
    </>
  );
};

export const passagesHint = (
  <p className={styles.note}>
    Passages finished since you opened Practice. It only goes up, so it has no arrow.
  </p>
);
