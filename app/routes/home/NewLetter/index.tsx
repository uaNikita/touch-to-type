import { useEffect, useState } from 'react';
import classNames from 'classnames';

import { useSelector } from 'store/react';
import Button from 'components/Button';
import Modal from 'components/Modal';
import {
  CAPITALS, COURSES, MARK_NAMES, lettersForLevel, unitsOf,
} from 'constants/learn';
import { languageOf } from 'constants/languages';
import type { Key, LanguageName, Row } from 'constants/languages/types';
import { wordsForLetters } from 'utils/generateLearnLesson';

import styles from './new-letter.module.scss';

// the three rows a touch typist reaches, and how far each sits to the right of the one above it
// on a real board, in keys — which is what makes the drawing read as a keyboard at a glance
const ROWS: [Row, number][] = [['top', 0], ['middle', 0.25], ['bottom', 0.75]];

const ROW_NAMES: Record<Row, string> = { top: 'top row', middle: 'home row', bottom: 'bottom row' };

// which finger reaches it, said the way a visitor would look for it on their own hands. a mark
// sits outside the three rows a touch typist reaches, so it has no row to name
const reachOf = (character: string, keys: Key[]) => {
  if (character === CAPITALS) {
    return 'Pinky finger on Shift — the hand that is not typing the letter';
  }

  const key = keys.find(({ key: own }) => own === character)
    ?? keys.find(({ shiftKey }) => shiftKey === character);

  if (!key?.hand) {
    return null;
  }

  return [
    `${key.hand === 'left' ? 'Left' : 'Right'} ${key.finger} finger`,
    key.row && ROW_NAMES[key.row],
    key.key !== character && 'with Shift',
  ].filter(Boolean).join(', ');
};

// where a mark that sits on a word turns up, since there are no words of its own to show for it
const WHERE: Record<string, string> = {
  [CAPITALS]: 'The first word of a sentence, and now and then another',
  '.': 'The end of a sentence — and the word after it starts with a capital',
  ',': 'After a word, now and then',
  '?': 'The end of a sentence, now and then',
};

// a few of the words the next lessons are drawn from: they carry a new letter and nothing that
// is still locked. the longest of them, since the list starts short and `tan · ten · tin` says
// less about what a letter opens up than `attention` does
const wordsWith = (
  language: LanguageName,
  opened: string[],
  open: string[],
) => wordsForLetters(language, open)
  .filter(word => opened.some(character => [...word].flatMap(unitsOf).includes(character)))
  .toSorted((a, b) => b.length - a.length)
  .slice(0, 4);

// the two cards with something to say beyond the letter. the rule that opened it is /help's to
// explain — said on every card it was the same sentence twenty-one times
const lastLetter = (marks: string[]) => {
  const next = and(marks.map(nameOf));

  return 'That was the last letter: the whole alphabet is open. '
    + `${next[0].toUpperCase()}${next.slice(1)} come next, one level each.`;
};

const LAST_ONE = 'That was the last one: everything is open. From here every lesson drills '
  + 'whatever is weakest.';

// what the title calls it: a letter by its capital, a mark by its name
const nameOf = (character: string) => {
  if (character === CAPITALS) {
    return MARK_NAMES[character];
  }

  return MARK_NAMES[character] ? `the ${MARK_NAMES[character]}` : character.toUpperCase();
};

const and = (items: string[]) => (items.length > 1
  ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
  : items[0]);

interface CardProps {
  language: LanguageName;
  opened: string[];
  level: number;
  keys: Key[];
  onClose: () => void;
}

const Card = ({
  language, opened, level, keys, onClose,
}: CardProps) => {
  const { alphabet, marks, maxLevel } = COURSES[language];
  const open = lettersForLevel(level, language);
  const capitals = opened.map(character => character.toUpperCase());
  const words = wordsWith(language, opened, open);
  const one = opened.length === 1;

  const names = opened.map(nameOf);
  const plural = !one || opened[0] === CAPITALS;
  const title = `${and(names)} ${plural ? 'are' : 'is'} open`;
  const heading = title[0].toUpperCase() + title.slice(1);

  const where = one ? WHERE[opened[0]] : undefined;

  let text = null;

  if (level >= maxLevel) {
    text = LAST_ONE;
  }
  else if (opened.includes(alphabet[alphabet.length - 1])) {
    text = lastLetter(marks);
  }

  // the board's letter keys, row by row, in the order the layout lists them
  const board = ROWS.map(([row, offset]) => ({
    row,
    offset,
    keys: keys.filter(key => key.type === 'letter' && key.row === row),
  }));

  // the board is the three rows a touch typist reaches, so a card for a mark has nothing on it to
  // light up — and nor does one for a letter outside them, like ё on the number row
  const drawsBoard = board.some(({ keys: rowKeys }) => (
    rowKeys.some(({ key }) => opened.includes(key))
  ));

  // the card's own button is focused by nothing — the modal takes the focus itself — so Enter is
  // offered here too: somebody who has just finished a lesson has their hands on the keys
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        onClose();
      }
    };

    document.addEventListener('keydown', onKeyDown);

    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <Modal
      className={styles.modal}
      label={heading}
      closeButton={false}
      onClose={onClose}
    >
      <div className={styles.card}>
        {/* the picture: the letter as a cap, and where it sits among the ones you know */}
        <div className={styles.picture} aria-hidden="true">
          <div className={styles.hero}>
            {capitals.map(capital => <span key={capital} className={styles.cap}>{capital}</span>)}
          </div>

          {drawsBoard && (
            <div className={styles.board}>
              {board.map(({ row, offset, keys: rowKeys }) => (
                <div key={row} className={styles.row} style={{ marginLeft: `calc(${offset} * var(--key))` }}>
                  {rowKeys.map(({ id, key }) => (
                    <span
                      key={id}
                      className={classNames(styles.key, {
                        [styles.opened]: opened.includes(key),
                        [styles.open]: open.includes(key) && !opened.includes(key),
                      })}
                    >
                      {key}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={styles.message}>
          <p className={styles.kicker}>{`Level ${level} of ${maxLevel}`}</p>
          <h2 className={styles.title}>{heading}</h2>

          {text && <p className={styles.text}>{text}</p>}

          <dl className={styles.facts}>
            {opened.map(character => {
              const reach = reachOf(character, keys);

              return reach && (
                <div key={character} className={styles.fact}>
                  <dt>{one ? 'Finger' : character.toUpperCase()}</dt>
                  <dd>{reach}</dd>
                </div>
              );
            })}

            {where && (
              <div className={styles.fact}>
                <dt>In lessons</dt>
                <dd>{where}</dd>
              </div>
            )}

            {words.length > 0 && (
              <div className={styles.fact}>
                <dt>New words</dt>
                <dd>{words.join(' · ')}</dd>
              </div>
            )}
          </dl>

          <div className={styles.actions}>
            <Button type="button" onClick={onClose}>Type it</Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

// a card for the letter a lesson has just opened. the level is watched rather than announced by
// the action that raised it, and that is safe because of where a level can change on this page:
// only a finished lesson raises it. signing in or out happens on pages of their own, and this
// mounts afresh at whatever level it finds, so a rise seen here is the lesson that just ended —
// and a fall (a 401 wiping the store) is nothing to send a card about.
//
// the level watched is the active course's, and the layout can change on this page: its gear is
// beside the board. a switch is another course's level rather than a rise, so it opens nothing
const NewLetter = () => {
  const { language, level, keys } = useSelector(({ learn, main, user }) => ({
    language: languageOf(user.keyboard),
    level: learn.progress[languageOf(user.keyboard)].level,
    keys: main.keys,
  }));

  const [seen, setSeen] = useState({ language, level });
  const [opened, setOpened] = useState<string[]>([]);

  // react's own pattern for state that follows a value from one render to the next: set during
  // the render that sees the change, so the card is up in the same commit as the new level
  if (language !== seen.language || level !== seen.level) {
    setSeen({ language, level });

    if (language !== seen.language) {
      setOpened([]);
    }
    else if (level > seen.level) {
      const before = lettersForLevel(seen.level, language).length;

      setOpened(lettersForLevel(level, language).slice(before));
    }
  }

  if (!opened.length) {
    return null;
  }

  return (
    <Card
      language={language}
      opened={opened}
      level={level}
      keys={keys}
      onClose={() => setOpened([])}
    />
  );
};

export default NewLetter;
