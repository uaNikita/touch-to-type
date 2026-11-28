import classNames from 'classnames';
import type { ReactNode } from 'react';

import { LETTER_ORDER, MASTERY_SAMPLES, MASTERY_THRESHOLD, lettersForLevel, nextLetter } from 'constants/learn';
import type { LetterMastery } from 'constants/learn';
import { keyboards } from 'constants/languages';
import type { KeyboardName } from 'constants/languages/types';

import styles from './progress.module.scss';

interface ProgressProps {
  level: number;
  letters: LetterMastery[];
  // what the last lesson unlocked, if anything — see LearnState
  introduced: string[];
  keyboard: KeyboardName;
}

// which finger types a character on this layout — the one thing worth knowing about a new
// letter before reaching for it
const fingerFor = (keyboard: KeyboardName, character: string) => {
  const key = keyboards
    .find(board => board.name === keyboard)
    ?.keys.find(candidate => candidate.key === character);

  return key?.hand ? `${key.hand} ${key.finger}` : null;
};

// news rather than a prize: which letter arrived, how to reach it, and what happens next. one
// line under the row and no button — a dialog would take the focus from the line, and the
// keystroke that finished the last lesson is often followed straight away by the next one
const announcement = (introduced: string[], keyboard: KeyboardName) => {
  if (!introduced.length) {
    return null;
  }

  const [character] = introduced;
  const finger = introduced.length === 1 ? fingerFor(keyboard, character) : null;

  return (
    <>
      {introduced.length === 1 ? 'New letter ' : 'New letters '}
      {introduced.map((letter, i) => (
        <span key={letter}>
          {i ? ', ' : ''}
          <b className={styles.newLetter}>{letter}</b>
        </span>
      ))}
      {finger ? ` — your ${finger} finger.` : '.'}
      {introduced.length === 1
        ? ` It turns up more often in your lessons until its score reaches ${MASTERY_THRESHOLD}.`
        : ` They turn up more often in your lessons until each one's score reaches ${MASTERY_THRESHOLD}.`}
    </>
  );
};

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
// first visit gets, where there is nothing to average at all. the card stays honest
const seededMastery = (letters: LetterMastery[]) => {
  const scored = letters.filter(letter => letter.typed > 0);

  if (!scored.length) {
    return LV2;
  }

  const average = scored.reduce((sum, letter) => sum + letter.mastery, 0) / scored.length;

  return Math.max(LV2, Math.round(average));
};

// only what the bar cannot show: that the score is capped by mileage rather than by accuracy —
// and only while that cap is what keeps it under 80. how far it is from 80 is the bar's own job
const noteFor = ({ mastery, typed }: LetterMastery) => {
  if (mastery >= MASTERY_THRESHOLD || typed >= MASTERY_SAMPLES) {
    return null;
  }

  return `Held down until you have typed it ${MASTERY_SAMPLES} times — ${MASTERY_SAMPLES - typed} to go.`;
};

interface CardProps {
  character: string;
  aside: ReactNode;
  record?: LetterMastery;
  children?: string | null;
}

const Card = ({ character, aside, record, children }: CardProps) => (
  <div className={styles.card}>
    <div className={styles.head}>
      {/* the cap already says the letter to a screen reader */}
      <span aria-hidden="true">{character.toUpperCase()}</span>
      {aside}
    </div>

    {record && (
      <>
        <div className={styles.bar} aria-hidden="true">
          <div className={styles.fill} style={{ width: `${record.mastery}%` }} />
          <div className={styles.mark} style={{ left: `${MASTERY_THRESHOLD}%` }} />
        </div>

        <dl className={styles.facts}>
          <dt>Recent accuracy</dt>
          <dd>{Math.round(record.accuracy * 100)}%</dd>
          <dt>Typed</dt>
          <dd>{record.typed}</dd>
          <dt>Missed</dt>
          <dd>{record.mistakes}</dd>
        </dl>
      </>
    )}

    {children && <p className={styles.note}>{children}</p>}
  </div>
);

// the curriculum as a row of keycaps, filled by how well each letter is typed. that fill is the
// whole of what the row says at a glance: how far along you are is how much gold there is, and
// which level you are on is how many caps are not dashed.
//
// the locked letters stay, dashed and in order, because seeing what is coming is half of what
// makes a progression feel like one. the numbers behind a cap are on a card under the pointer
const Progress = ({
  level, letters, introduced, keyboard,
}: ProgressProps) => {
  const unlocked = lettersForLevel(level);
  const next = nextLetter(level);
  const seeded = seededMastery(letters);

  const letterNodes = LETTER_ORDER.map(character => {
    if (!unlocked.includes(character)) {
      const ahead = LETTER_ORDER.indexOf(character) - LETTER_ORDER.indexOf(next ?? character);

      return (
        <li key={character} className={classNames(styles.letter, styles.locked)}>
          {character}
          {ahead ? (
            <Card character={character} aside={<span className={styles.label}>locked</span>}>
              {`Opens after ${ahead} more ${ahead === 1 ? 'letter' : 'letters'}.`}
            </Card>
          ) : (
            <Card character={character} aside={<span className={styles.label}>next</span>}>
              {`Opens when every letter before it reaches ${MASTERY_THRESHOLD}.`}
            </Card>
          )}
        </li>
      );
    }

    const record = letters.find(letter => letter.character === character);

    if (!record?.typed) {
      return (
        <li
          key={character}
          className={classNames(styles.letter, step(seeded), {
            [styles.arrived]: introduced.includes(character),
          })}
        >
          {character}
          <Card character={character} aside={<span className={styles.label}>new</span>}>
            {`Not typed yet. It turns up more often in your lessons until its score reaches ${MASTERY_THRESHOLD}.`}
          </Card>
        </li>
      );
    }

    return (
      <li key={character} className={classNames(styles.letter, step(record.mastery))}>
        {character}
        <Card character={character} aside={record.mastery} record={record}>
          {noteFor(record)}
        </Card>
      </li>
    );
  });

  return (
    <div className={styles.root}>
      <ul className={styles.letters}>{letterNodes}</ul>
      {/* always in the markup, so a screen reader is already listening when the news lands */}
      <p className={styles.announcement} role="status">{announcement(introduced, keyboard)}</p>
    </div>
  );
};

export default Progress;
