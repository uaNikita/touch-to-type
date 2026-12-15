import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { CSSProperties, ReactNode } from 'react';

import {
  CAPITALS, COURSES, MARK_IDS, MASTERY_SAMPLES, MASTERY_THRESHOLD, REACH_TARGET_MS,
  lettersForLevel, nextLetter, takesShift,
} from 'constants/learn';
import type { LetterMastery } from 'constants/learn';
import type { LanguageName } from 'constants/languages/types';
import { useSelector } from 'store/react';

import styles from './progress.module.scss';

interface ProgressProps {
  language: LanguageName;
  level: number;
  letters: LetterMastery[];
}

// how much accent a cap carries below the threshold: a trace at a score of nothing, up to about
// half at the one just under it. the ceiling is the half the old third step stood at, the most
// the ink on the cap still reads through
const FILL_FLOOR = 8;
const FILL_CEILING = 48;

// a cap is filled in proportion to its score, so each letter reads as a rating of its own rather
// than as one of a few verdicts. the one step left is the threshold, where the cap goes solid:
// reaching it is the letter no longer holding the level back, and that is the one event worth
// telling apart from a letter merely scoring well
const fillOf = (mastery: number): CSSProperties | undefined => {
  if (mastery >= MASTERY_THRESHOLD) {
    return undefined;
  }

  const fill = FILL_FLOOR + (FILL_CEILING - FILL_FLOOR) * (mastery / MASTERY_THRESHOLD);

  return { '--fill': `${Math.round(fill)}%` } as CSSProperties;
};

const capOf = (mastery: number) => (
  mastery >= MASTERY_THRESHOLD ? styles.mastered : styles.rated
);

// only what the bar cannot show: that something other than accuracy is keeping the score under
// the threshold — the mileage while it is short, and after that the time, but only once the
// accuracy would pass by itself. a letter missed too often is held by that first, and blaming
// the time would have the visitor slow down for misses. how far it is from the threshold is the
// bar's own job
const noteFor = (t: TFunction, {
  mastery, typed, accuracy, timed, ms,
}: LetterMastery) => {
  if (mastery >= MASTERY_THRESHOLD) {
    return null;
  }

  if (typed < MASTERY_SAMPLES) {
    return t('progress.heldBySamples', { count: MASTERY_SAMPLES, left: MASTERY_SAMPLES - typed });
  }

  if (timed && ms > REACH_TARGET_MS && Math.round(100 * accuracy) >= MASTERY_THRESHOLD) {
    return t('progress.heldByTime', { ms, target: REACH_TARGET_MS });
  }

  return null;
};

// what the cap itself says. a letter is read out as it is; a mark's glyph would be read as a glyph
// — `⇧` as an arrow — so it is hidden from a screen reader, and the card under it names the mark
const face = (character: string) => (
  MARK_IDS[character] ? <span aria-hidden="true">{character}</span> : character
);

const timeOf = (t: TFunction, { timed, ms }: LetterMastery, shifted: boolean) => {
  if (timed) {
    return t('progress.ms', { ms });
  }

  return shifted ? t('progress.untimedShift') : t('progress.untimed');
};

interface CardProps {
  character: string;
  aside: ReactNode;
  record?: LetterMastery;
  // a unit typed with Shift held is never timed, so it has no time coming either
  shifted?: boolean;
  children?: string | null;
}

const Card = ({
  character, aside, record, shifted = false, children,
}: CardProps) => {
  const { t } = useTranslation();
  const mark = MARK_IDS[character];

  return (
    <div className={styles.card}>
      <div className={styles.head}>
        {/* the cap has already said a letter, so the card's copy of it is not read again. a mark's
          name is, since the cap leaves it out, and `⇧` alone could be the key rather than the
          capitals it stands for */}
        <span>
          <span aria-hidden="true">{character.toUpperCase()}</span>
          {mark && <span className={styles.label}>{` ${t(`marks.${mark}`)}`}</span>}
        </span>
        {aside}
      </div>

      {record && (
        <>
          <div className={styles.bar} aria-hidden="true">
            <div className={styles.fill} style={{ width: `${record.mastery}%` }} />
            <div className={styles.mark} style={{ left: `${MASTERY_THRESHOLD}%` }} />
          </div>

          <dl className={styles.facts}>
            <dt>{t('progress.accuracy')}</dt>
            <dd>{Math.round(record.accuracy * 100)}%</dd>
            <dt>{t('progress.reach')}</dt>
            <dd>{timeOf(t, record, shifted)}</dd>
            <dt>{t('progress.typed')}</dt>
            <dd>{record.typed}</dd>
            <dt>{t('progress.missed')}</dt>
            <dd>{record.mistakes}</dd>
          </dl>
        </>
      )}

      {children && <p className={styles.note}>{children}</p>}
    </div>
  );
};

// the curriculum as a row of keycaps, filled by how well each letter is typed. that fill is the
// whole of what the row says at a glance: how far along you are is how much of the row is
// filled, and which level you are on is how many caps are not dashed.
//
// the locked letters stay, dashed and in order, because seeing what is coming is half of what
// makes a progression feel like one. the numbers behind a cap are on a card under the pointer
const Progress = ({ language, level, letters }: ProgressProps) => {
  const { t } = useTranslation();
  const keys = useSelector(({ main }) => main.keys);
  const { order } = COURSES[language];
  const unlocked = lettersForLevel(level, language);
  const next = nextLetter(level, language);

  const letterNodes = order.map(character => {
    if (!unlocked.includes(character)) {
      // the next one opens with the level after this, and each one after it a level later
      const ahead = order.indexOf(character) - order.indexOf(next ?? character);

      return (
        <li key={character} className={classNames(styles.letter, styles.locked)}>
          {face(character)}
          {ahead ? (
            <Card character={character} aside={<span className={styles.label}>{t('progress.locked')}</span>}>
              {t('progress.opensAt', { level: level + 1 + ahead })}
            </Card>
          ) : (
            <Card character={character} aside={<span className={styles.label}>{t('progress.next')}</span>}>
              {t('progress.opensNext', { threshold: MASTERY_THRESHOLD })}
            </Card>
          )}
        </li>
      );
    }

    const record = letters.find(letter => letter.character === character);

    // a letter not typed yet is drawn at a score of nothing, where every letter starts. a low
    // score is not a weakness, and it is the one nothing can fall below, so whatever its first
    // lesson earns, the cap only ever fills. it was drawn at the row's average once, and the first
    // lesson then took it down: `MASTERY_SAMPLES` touches are what a full score needs, and that
    // lesson gives it far fewer
    if (!record?.typed) {
      return (
        <li key={character} className={classNames(styles.letter, capOf(0))} style={fillOf(0)}>
          {face(character)}
          <Card character={character} aside={<span className={styles.label}>{t('progress.new')}</span>}>
            {t('progress.notTyped', { threshold: MASTERY_THRESHOLD })}
          </Card>
        </li>
      );
    }

    return (
      <li
        key={character}
        className={classNames(styles.letter, capOf(record.mastery))}
        style={fillOf(record.mastery)}
      >
        {face(character)}
        <Card
          character={character}
          aside={record.mastery}
          record={record}
          shifted={character === CAPITALS || takesShift(keys, character)}
        >
          {noteFor(t, record)}
        </Card>
      </li>
    );
  });

  return <ul className={styles.letters}>{letterNodes}</ul>;
};

export default Progress;
