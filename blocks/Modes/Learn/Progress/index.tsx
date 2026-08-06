import classNames from 'classnames';

import {
  LETTER_ORDER,
  MASTERY_THRESHOLD,
  lettersForLevel,
  levelProgress,
  masteryOf,
  nextLetter,
} from 'constants/learn';
import type { LetterMastery } from 'constants/learn';

import styles from './progress.module.scss';

interface ProgressProps {
  level: number;
  letters: LetterMastery[];
}

// what the visitor is told about where they are: the level, how far through it they are, and
// a score per letter — so "why am I still here" always has an answer on screen. the locked
// letters are shown too, greyed and in curriculum order, because seeing what is coming is
// half of what makes a progression feel like one.
//
// the mastery number is printed beside every bar rather than left to the fill alone: a length
// is a comparison, and the visitor is asking an absolute question — is this one done yet
const Progress = ({ level, letters }: ProgressProps) => {
  const unlocked = lettersForLevel(level);
  const percent = levelProgress({ level, letters });
  const coming = nextLetter(level);

  const letterNodes = LETTER_ORDER.map(character => {
    const isUnlocked = unlocked.includes(character);
    const mastery = masteryOf(letters, character);

    if (!isUnlocked) {
      return (
        <li key={character} className={classNames(styles.letter, styles.letter_locked)}>
          <span className={styles.character}>{character}</span>
        </li>
      );
    }

    return (
      <li
        key={character}
        className={classNames(styles.letter, {
          [styles.letter_mastered]: mastery >= MASTERY_THRESHOLD,
        })}
      >
        <span className={styles.character}>{character}</span>
        <span className={styles.score}>{mastery}</span>
        <span className={styles.meter}>
          <span className={styles.meterFill} style={{ width: `${mastery}%` }} />
        </span>
      </li>
    );
  });

  return (
    <section className={styles.root}>
      <header className={styles.head}>
        <h3 className={styles.level}>{`Level ${level}`}</h3>
        <span className={styles.percent}>{`${percent}%`}</span>
      </header>

      <div className={styles.bar}>
        <div className={styles.barFill} style={{ width: `${percent}%` }} />
      </div>

      <p className={styles.hint}>
        {coming
          ? `Every letter to ${MASTERY_THRESHOLD} unlocks ${coming.toUpperCase()}`
          : `Every letter is unlocked — keep them all above ${MASTERY_THRESHOLD}`}
      </p>

      <ul className={styles.letters}>{letterNodes}</ul>
    </section>
  );
};

export default Progress;
