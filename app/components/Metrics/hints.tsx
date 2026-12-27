import { useTranslation } from 'react-i18next';

import { SPEED_UNIT, fixed } from 'constants/i18n';
import { CHARS_PER_WORD, TREND_MIN_RUNS } from 'constants/metrics';
import type { RunMetrics, Trend } from 'constants/metrics';
import { useSelector } from 'store/react';
import { useLocale } from '../useLocale';

import type { MetricTile } from '.';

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

// how a figure is read out: the locale's decimal mark, and the unit a speed is in — the one the
// visitor picked, or the locale's own. every run is kept in wpm, so reading characters a minute is
// a multiplication on the way to the screen
export const useFigures = () => {
  const locale = useLocale();
  const chosen = useSelector(({ user }) => user.speedUnit);
  const unit = chosen === 'locale' ? SPEED_UNIT[locale] : chosen;
  const cpm = unit === 'cpm';

  return {
    unit,
    cpm,
    speed: (wpm: number) => (cpm ? wpm * CHARS_PER_WORD : wpm),
    // characters a minute are whole where words are not
    formatSpeed: (value: number) => fixed(locale, value, cpm ? 0 : 1),
    formatPercent: (value: number) => `${fixed(locale, value, 2)}%`,
    format: (value: number, digits: number) => fixed(locale, value, digits),
  };
};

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

// the same sentence under all three sums, since one arrow rule covers them
const ArrowNote = ({ trend, note, unit }: Pick<HintContext, 'trend' | 'note' | 'unit'>) => {
  const { t } = useTranslation();

  if (note) {
    return <p className={styles.note}>{note}</p>;
  }

  return (
    <p className={styles.note}>
      {trend
        ? t(`metrics.arrow.${unit}`, { count: trend.runs })
        : t(`metrics.arrowSoon.${unit}`, { count: TREND_MIN_RUNS * 2, half: TREND_MIN_RUNS })}
    </p>
  );
};

const SpeedHint = ({
  run, trend, note, unit,
}: HintContext) => {
  const { t } = useTranslation();
  const { unit: speedUnit, cpm, format } = useFigures();
  const speedName = t(`units.${speedUnit}`);

  // the key that started the clock took no time of its own — see `wpmOf`
  const timed = run && Math.max(0, run.landed - 1);
  // two places, because one is coarse enough to move the speed it is meant to explain
  const seconds = run?.seconds.toFixed(2);
  const perMinute = run && (timed! / Number(seconds)) * 60;

  // characters a minute need no word to divide by, so that term leaves the sum
  const parts: Part[] = cpm
    ? [
      { figure: timed?.toString(), caption: t('metrics.formula.rightLessOne') },
      '÷',
      { figure: seconds && format(Number(seconds), 2), caption: t('metrics.formula.seconds') },
      '×',
      { figure: '60', caption: t('metrics.formula.perMinute') },
      equals(!run || Math.round(perMinute!) === Math.round(run.wpm * CHARS_PER_WORD)),
      { figure: run ? format(run.wpm * CHARS_PER_WORD, 0) : undefined, caption: speedName },
    ]
    : [
      { figure: timed?.toString(), caption: t('metrics.formula.rightLessOne') },
      '÷',
      // a figure even before the first run, as the 60 is: the terms that never change
      { figure: String(CHARS_PER_WORD), caption: t('metrics.formula.perWord') },
      '÷',
      { figure: seconds && format(Number(seconds), 2), caption: t('metrics.formula.seconds') },
      '×',
      { figure: '60', caption: t('metrics.formula.perMinute') },
      equals(!run || (perMinute! / CHARS_PER_WORD).toFixed(1) === run.wpm.toFixed(1)),
      { figure: run ? format(run.wpm, 1) : undefined, caption: speedName },
    ];

  return (
    <>
      <Formula parts={parts} />
      <p className={styles.note}>{t(`metrics.speedNote.${speedUnit}`)}</p>
      <ArrowNote trend={trend} note={note} unit={unit} />
    </>
  );
};

const AccuracyHint = ({
  run, trend, note, unit,
}: HintContext) => {
  const { t } = useTranslation();
  const { formatPercent } = useFigures();

  return (
    <>
      <Formula
        parts={[
          { figure: run?.landed.toString(), caption: t('metrics.formula.right') },
          '÷',
          { figure: run?.typed.toString(), caption: t('metrics.formula.pressed') },
          '=',
          { figure: run ? formatPercent(run.accuracy) : undefined, caption: t('metrics.formula.accuracy') },
        ]}
      />
      <p className={styles.note}>{t('metrics.accuracyNote')}</p>
      <ArrowNote trend={trend} note={note} unit={unit} />
    </>
  );
};

export const ScoreHint = ({
  run, trend, note, unit,
}: HintContext) => {
  const { t } = useTranslation();
  const { cpm, format } = useFigures();

  // the score is reckoned in wpm whatever speed is read out in, so the sum says so
  const wpm = run?.wpm.toFixed(2);
  const accuracy = run?.accuracy.toFixed(2);
  const product = run && (run.words * Number(wpm) * Number(accuracy)) / 100;
  const exact = !run || Math.round(product!) === run.score;

  return (
    <>
      <Formula
        parts={[
          { figure: run ? format(run.words, 1) : undefined, caption: t('metrics.formula.words') },
          '×',
          { figure: wpm && format(Number(wpm), 2), caption: cpm ? `${t('units.cpm')} ÷ ${CHARS_PER_WORD}` : t('units.wpm') },
          '×',
          { figure: accuracy && `${format(Number(accuracy), 2)}%`, caption: t('metrics.formula.accuracy') },
          equals(exact),
          { figure: run?.score.toString(), caption: t('metrics.formula.score') },
        ]}
      />
      {/* scoreOf in constants/metrics.ts: 0.9 cubed is 0.73 and 0.8 cubed is 0.51 */}
      <p className={styles.note}>{t('metrics.scoreNote')}</p>
      <ArrowNote trend={trend} note={note} unit={unit} />
    </>
  );
};

export const PassagesHint = () => {
  const { t } = useTranslation();

  return <p className={styles.note}>{t('metrics.passagesNote')}</p>;
};

// the two tiles both modes open with; what follows them is the mode's own
export const useRunTiles = (hint: HintContext): MetricTile[] => {
  const { t } = useTranslation();
  const {
    unit, speed, formatSpeed, formatPercent,
  } = useFigures();
  const { run, trend } = hint;

  return [
    {
      label: t('metrics.speed', { unit: t(`units.${unit}`) }),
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
  ];
};
