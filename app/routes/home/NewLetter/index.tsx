import { useEffect, useState } from 'react';
import classNames from 'classnames';

import { useSelector } from 'store/react';
import Button from 'components/Button';
import Modal from 'components/Modal';
import {
  LETTER_ORDER, MAX_LEVEL, lettersForLevel,
} from 'constants/learn';
import { languages } from 'constants/languages';
import type { Key, Row } from 'constants/languages/types';

import styles from './new-letter.module.scss';

// the three rows a touch typist reaches, and how far each sits to the right of the one above it
// on a real board, in keys — which is what makes the drawing read as a keyboard at a glance
const ROWS: [Row, number][] = [['top', 0], ['middle', 0.25], ['bottom', 0.75]];

const ROW_NAMES: Record<Row, string> = { top: 'top row', middle: 'home row', bottom: 'bottom row' };

const learnWords = languages.find(language => language.name === 'english')?.learnWords ?? [];

// which finger reaches it, said the way a visitor would look for it on their own hands
const reachOf = (key: Key | undefined) => {
  if (!key?.hand || !key.row) {
    return null;
  }

  return `${key.hand === 'left' ? 'Left' : 'Right'} ${key.finger} finger, ${ROW_NAMES[key.row]}`;
};

// a few of the words the next lessons are drawn from: they carry a new letter and nothing that
// is still locked. the longest of them, since the list starts short and `tan · ten · tin` says
// less about what a letter opens up than `attention` does
const wordsWith = (opened: string[], open: string[]) => learnWords
  .filter(word => opened.some(character => word.includes(character))
    && [...word].every(character => open.includes(character)))
  .toSorted((a, b) => b.length - a.length)
  .slice(0, 4);

// the one card with something to say beyond the letter. the rule that opened it is /help's to
// explain — said on every card it was the same sentence twenty-one times
const LAST_LETTER = 'That was the last one: the whole alphabet is open. From here every lesson '
  + 'drills whatever is weakest.';

const and = (items: string[]) => (items.length > 1
  ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
  : items[0]);

interface CardProps {
  opened: string[];
  level: number;
  keys: Key[];
  onClose: () => void;
}

const Card = ({
  opened, level, keys, onClose,
}: CardProps) => {
  const open = lettersForLevel(level);
  const capitals = opened.map(character => character.toUpperCase());
  const words = wordsWith(opened, open);
  const one = opened.length === 1;
  const text = level >= MAX_LEVEL ? LAST_LETTER : null;

  // the board's letter keys, row by row, in the order the layout lists them
  const board = ROWS.map(([row, offset]) => ({
    row,
    offset,
    keys: keys.filter(key => key.type === 'letter' && key.row === row),
  }));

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
      label={one ? 'New letter' : 'New letters'}
      closeButton={false}
      onClose={onClose}
    >
      <div className={styles.card}>
        {/* the picture: the letter as a cap, and where it sits among the ones you know */}
        <div className={styles.picture} aria-hidden="true">
          <div className={styles.hero}>
            {capitals.map(capital => <span key={capital} className={styles.cap}>{capital}</span>)}
          </div>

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
        </div>

        <div className={styles.message}>
          <p className={styles.kicker}>{`Level ${level} · ${open.length} of ${LETTER_ORDER.length} letters`}</p>
          <h2 className={styles.title}>{`${and(capitals)} ${one ? 'is' : 'are'} open`}</h2>

          {text && <p className={styles.text}>{text}</p>}

          <dl className={styles.facts}>
            {opened.map(character => {
              const reach = reachOf(keys.find(key => key.key === character));

              return reach && (
                <div key={character} className={styles.fact}>
                  <dt>{one ? 'Finger' : character.toUpperCase()}</dt>
                  <dd>{reach}</dd>
                </div>
              );
            })}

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
// and a fall (a 401 wiping the store) is nothing to send a card about
const NewLetter = () => {
  const { level, keys } = useSelector(({ learn, main }) => ({
    level: learn.level,
    keys: main.keys,
  }));

  const [seen, setSeen] = useState(level);
  const [opened, setOpened] = useState<string[]>([]);

  // react's own pattern for state that follows a value from one render to the next: set during
  // the render that sees the change, so the card is up in the same commit as the new level
  if (level !== seen) {
    setSeen(level);

    if (level > seen) {
      setOpened(lettersForLevel(level).slice(lettersForLevel(seen).length));
    }
  }

  if (!opened.length) {
    return null;
  }

  return <Card opened={opened} level={level} keys={keys} onClose={() => setOpened([])} />;
};

export default NewLetter;
