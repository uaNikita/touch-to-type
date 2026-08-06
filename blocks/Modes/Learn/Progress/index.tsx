import classNames from 'classnames';

import { LETTER_ORDER, MASTERY_THRESHOLD, lettersForLevel, masteryOf } from 'constants/learn';
import type { LetterMastery } from 'constants/learn';

import styles from './progress.module.scss';

interface ProgressProps {
  level: number;
  letters: LetterMastery[];
}

// the design's four steps, which the keyboard heat map uses for the same quantity. the top one
// is `MASTERY_THRESHOLD` rather than a round number, so a letter reaching solid gold and a
// letter no longer holding the level back are the same event — the visitor never has to be
// told which of the two a colour meant
const step = (mastery: number) => {
  if (mastery >= MASTERY_THRESHOLD) {
    return styles.letter_lv4;
  }

  if (mastery >= 60) {
    return styles.letter_lv3;
  }

  if (mastery >= 40) {
    return styles.letter_lv2;
  }

  return styles.letter_lv1;
};

// the curriculum as a row of keycaps, filled by how well each letter is typed. that fill is the
// whole of what this says now: the level number, the percentage and the bar under them are
// gone, because the caps already carry both answers — how far along you are is how much gold
// there is, and which level you are on is how many caps are not dashed.
//
// the locked letters stay, dashed and in order, because seeing what is coming is half of what
// makes a progression feel like one. the exact score is on every cap as a `title`
const Progress = ({ level, letters }: ProgressProps) => {
  const unlocked = lettersForLevel(level);

  const letterNodes = LETTER_ORDER.map(character => {
    if (!unlocked.includes(character)) {
      return (
        <li
          key={character}
          className={classNames(styles.letter, styles.letter_locked)}
          title={`${character.toUpperCase()} — locked`}
        >
          {character}
        </li>
      );
    }

    // unlocked but never typed: an empty cap rather than the weakest step. a letter with no
    // touches behind it scores zero, and colouring that as a problem would meet every new
    // visitor with a row of red for letters they have not been asked for yet
    const touched = letters.find(letter => letter.character === character)?.typed;
    const mastery = masteryOf(letters, character);

    return (
      <li
        key={character}
        className={classNames(styles.letter, touched ? step(mastery) : null)}
        title={touched ? `${character.toUpperCase()} — ${mastery}` : `${character.toUpperCase()} — not typed yet`}
      >
        {character}
      </li>
    );
  });

  return <ul className={styles.letters}>{letterNodes}</ul>;
};

export default Progress;
