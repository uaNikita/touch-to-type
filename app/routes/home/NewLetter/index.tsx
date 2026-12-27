import { useEffect, useState } from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

import { useSelector } from 'store/react';
import Button from 'components/Button';
import Modal from 'components/Modal';
import {
  CAPITALS, COURSES, MARK_IDS, capitalOf, lettersForLevel, unitsOf,
} from 'constants/learn';
import { listOf } from 'constants/i18n';
import { languageOf } from 'constants/languages';
import type { Key, LanguageName, Row } from 'constants/languages/types';
import { wordsForLetters } from 'utils/generateLearnLesson';
import { useLocale } from 'components/useLocale';

import styles from './new-letter.module.scss';

// the three rows a touch typist reaches — each the stretch of the layout between the two keys
// either side of it — and how far each sits to the right of the one above it on a real board, in
// keys, which is what makes the drawing read as a keyboard at a glance
const ROWS: [Row, string, string, number][] = [
  ['top', 'Tab', 'Caps', 0],
  ['middle', 'Caps', 'Enter', 0.25],
  ['bottom', 'Left Shift', 'Right Shift', 0.75],
];

// a row's keys from its first to its last letter. a key that types something else keeps its
// place as an empty cap: dvorak opens its top row with three marks and its bottom row with one,
// and counting letters alone from the left drew p where q is
const rowOf = (keys: Key[], from: string, to: string) => {
  const start = keys.findIndex(({ id }) => id === from);
  const end = keys.findIndex(({ id }) => id === to);

  if (start < 0 || end < 0) {
    return [];
  }

  const span = keys.slice(start + 1, end);

  return span.slice(0, span.findLastIndex(({ type }) => type === 'letter') + 1);
};

// which finger reaches it, said the way a visitor would look for it on their own hands. a mark
// sits outside the three rows a touch typist reaches, so it has no row to name
const reachOf = (t: TFunction, character: string, keys: Key[]) => {
  if (character === CAPITALS) {
    return t('newLetter.capitalsReach');
  }

  const key = keys.find(({ key: own }) => own === character)
    ?? keys.find(({ shiftKey }) => shiftKey === character);

  if (!key?.hand) {
    return null;
  }

  return [
    t('newLetter.handFinger', {
      hand: t(`newLetter.hand.${key.hand}`),
      finger: t(`newLetter.fingers.${key.finger}`),
    }),
    key.row && t(`newLetter.rows.${key.row}`),
    key.key !== character && t('newLetter.withShift'),
  ].filter(Boolean).join(', ');
};

// where a mark that sits on a word turns up, since there are no words of its own to show for it.
// the apostrophe and the hyphen sit inside a word, which the words on the card already show
const WHERE = ['capitals', 'fullStop', 'comma', 'questionMark'] as const;

const whereOf = (t: TFunction, character: string) => {
  const mark = WHERE.find(id => id === MARK_IDS[character]);

  return mark && t(`newLetter.where.${mark}`);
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

// what a sentence calls it: a letter by its capital, a mark by its name — "the full stop", where
// english wants the article and russian has none to want
const nameOf = (t: TFunction, character: string) => {
  const mark = MARK_IDS[character];

  if (!mark) {
    return capitalOf(character);
  }

  return mark === 'capitals' ? t('marks.capitals') : t('newLetter.the', { name: t(`marks.${mark}`) });
};

// the heading. one mark has a sentence of its own, since its name is not a letter's and in
// russian its gender is not either
const headingOf = (t: TFunction, names: string, opened: string[]) => {
  const mark = opened.length === 1 ? MARK_IDS[opened[0]] : undefined;

  if (mark === 'capitals') {
    return t('newLetter.capitals');
  }

  return mark
    ? t('newLetter.mark', { name: t(`marks.${mark}`) })
    : t('newLetter.letters', { count: opened.length, names });
};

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
  const { t } = useTranslation();
  const locale = useLocale();

  const { alphabet, marks, maxLevel } = COURSES[language];
  const open = lettersForLevel(level, language);
  const capitals = opened.map(capitalOf);
  const words = wordsWith(language, opened, open);
  const one = opened.length === 1;

  const names = listOf(locale, opened.map(character => nameOf(t, character)));
  const heading = headingOf(t, names, opened);

  const where = one ? whereOf(t, opened[0]) : undefined;

  // the two cards with something to say beyond the letter. the rule that opened it is /help's to
  // explain — said on every card it was the same sentence twenty-one times
  let text = null;

  if (level >= maxLevel) {
    text = t('newLetter.lastOne');
  }
  else if (opened.includes(alphabet[alphabet.length - 1])) {
    text = t('newLetter.lastLetter', {
      marks: listOf(locale, marks.map(character => nameOf(t, character))),
    });
  }

  const board = ROWS.map(([row, from, to, offset]) => ({
    row, offset, keys: rowOf(keys, from, to),
  }));

  // the board is the three rows a touch typist reaches, so a card for a mark has nothing on it to
  // light up — and nor does one for a letter outside them, like ё on the number row
  const drawsBoard = board.some(({ keys: rowKeys }) => (
    rowKeys.some(({ key, type }) => type === 'letter' && opened.includes(key))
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
                  {rowKeys.map(({ id, key, type }) => (type === 'letter'
                    ? (
                      <span
                        key={id}
                        className={classNames(styles.key, {
                          [styles.opened]: opened.includes(key),
                          [styles.open]: open.includes(key) && !opened.includes(key),
                        })}
                      >
                        {capitalOf(key)}
                      </span>
                    )
                    : <span key={id} className={styles.key} />))}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={styles.message}>
          <p className={styles.kicker}>{t('newLetter.level', { level, max: maxLevel })}</p>
          <h2 className={styles.title}>{heading}</h2>

          {text && <p className={styles.text}>{text}</p>}

          <dl className={styles.facts}>
            {opened.map(character => {
              const reach = reachOf(t, character, keys);

              return reach && (
                <div key={character} className={styles.fact}>
                  {one
                    ? <dt>{t('newLetter.finger')}</dt>
                    : <dt className={styles.letter}>{capitalOf(character)}</dt>}
                  <dd>{reach}</dd>
                </div>
              );
            })}

            {where && (
              <div className={styles.fact}>
                <dt>{t('newLetter.inLessons')}</dt>
                <dd>{where}</dd>
              </div>
            )}

            {words.length > 0 && (
              <div className={styles.fact}>
                <dt>{t('newLetter.newWords')}</dt>
                <dd>{words.join(' · ')}</dd>
              </div>
            )}
          </dl>

          <div className={styles.actions}>
            <Button type="button" onClick={onClose}>{t('newLetter.start')}</Button>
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
