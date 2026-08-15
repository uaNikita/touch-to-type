import classNames from 'classnames';

import { LETTER_ORDER, MASTERY_THRESHOLD, lettersForLevel, masteryOf } from 'constants/learn';
import type { LetterMastery } from 'constants/learn';

import styles from './progress.module.scss';

interface ProgressProps {
  level: number;
  letters: LetterMastery[];
}

// where the three lower steps begin. the top one is `MASTERY_THRESHOLD` rather than a round
// number, so a letter reaching solid gold and a letter no longer holding the level back are the
// same event — the visitor never has to be told which of the two a colour meant
const LV3 = 60;
const LV2 = 40;

// the design's four steps, which the keyboard heat map uses for the same quantity
const step = (mastery: number) => {
  if (mastery >= MASTERY_THRESHOLD) {
    return styles.lv4;
  }

  if (mastery >= LV3) {
    return styles.lv3;
  }

  if (mastery >= LV2) {
    return styles.lv2;
  }

  return styles.lv1;
};

// what an unlocked letter is drawn at until it has been typed: how the visitor is scoring on the
// letters that do have touches behind them, so a new one joins the row at the level the row is
// already at rather than as a hole in it.
//
// never below the first gold step, and that is the half that matters — a letter nobody has been
// asked for yet cannot be a weakness, so it is never drawn as the red one. it is also what a
// first visit gets, where there is nothing to average at all. the `title` stays honest
const seededMastery = (letters: LetterMastery[]) => {
  const scored = letters.filter(letter => letter.typed > 0);

  if (!scored.length) {
    return LV2;
  }

  const average = scored.reduce((sum, letter) => sum + letter.mastery, 0) / scored.length;

  return Math.max(LV2, Math.round(average));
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
  const seeded = seededMastery(letters);

  const letterNodes = LETTER_ORDER.map(character => {
    if (!unlocked.includes(character)) {
      return (
        <li
          key={character}
          className={classNames(styles.letter, styles.locked)}
          title={`${character.toUpperCase()} — locked`}
        >
          {character}
        </li>
      );
    }

    const touched = letters.find(letter => letter.character === character)?.typed;
    const mastery = masteryOf(letters, character);

    return (
      <li
        key={character}
        className={classNames(styles.letter, step(touched ? mastery : seeded))}
        title={touched ? `${character.toUpperCase()} — ${mastery}` : `${character.toUpperCase()} — not typed yet`}
      >
        {character}
      </li>
    );
  });

  return <ul className={styles.letters}>{letterNodes}</ul>;
};

export default Progress;
