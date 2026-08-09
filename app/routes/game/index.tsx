import { Component, createRef } from 'react';
import _ from 'lodash';
import classNames from 'classnames';

import { useActions, useSelector } from 'store/react';
import type { StoreActions } from 'store/types';
import { keyboards, languages } from 'constants/languages';
import type { Nouns } from 'constants/languages/types';

import { copy, pageMeta } from 'constants/meta';
import TypingSurface from 'components/TypingSurface';
import TypingText from 'components/TypingText';
import { RotateCw } from 'lucide-react';

import type { Route } from './+types/index';

import styles from './game-area.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.game);

const maxLevel = 20;

// three words to clear level one, and a fifth more at each level after it
const levelsLimits = [3];

for (let i = 1; i < maxLevel; i += 1) {
  levelsLimits.push(Math.round(levelsLimits[i - 1] * 1.2));
}

interface AreaProps {
  keyboard: string;
  typeChar: StoreActions['typeChar'];
  setCharToType: StoreActions['setCharToType'];
  addTouch: StoreActions['addTouch'];
  processAddStatistic: StoreActions['processAddStatistic'];
}

// a word on its way across the area, placed in pixels
interface FallingWord {
  top: number;
  left: number;
  word: string;
}

// the word at the front of the queue, split at the caret
interface WordToType {
  typed: string | null;
  last: string | null;
}

// setState merges whole keys while the round assembles its next state a key at a time,
// which is what the `as AreaState` on a deliberately incomplete patch below is for
interface AreaState {
  words: FallingWord[];
  // null while the round is running, then whether it was won
  result: boolean | null;
  wordToType: WordToType;
  level: number;
  levelLimit: number;
  score: number;
}

interface Timeouts {
  move?: ReturnType<typeof setTimeout>;
  addWord?: ReturnType<typeof setTimeout>;
}

// the round below is imperative — self-scheduling timers, a word list it mutates as the
// words fall, and handlers that have to read the state as it stands at the keystroke —
// so it stays a class. `Area` renders it; everything a hook can answer is answered above
class Area extends Component<AreaProps, AreaState> {
  // the play area's own box, which a falling word is placed against
  area = createRef<HTMLDivElement>();

  // both are set by start(), and `timeouts` doubles as whether the round has begun
  nouns: Nouns | undefined;

  timeouts: Timeouts | undefined;

  areaWidth = 900;

  step = 20;

  slots = 6;

  wordHeight = 26;

  timeout = 1000;

  maxLevel = maxLevel;

  levelsLimits = levelsLimits;

  state: AreaState = {
    words: [],
    result: null,
    wordToType: {
      typed: null,
      last: null,
    },
    level: 1,
    levelLimit: levelsLimits[0],
    score: 0,
  };

  componentDidMount = () => {
    const {
      props: {
        setCharToType,
      },
    } = this;

    setCharToType(null);
  };

  // the timers reschedule themselves, so leaving mid-round used to leave two of them running
  // against a component that is no longer there
  componentWillUnmount = () => {
    this.clearTimeouts();
  };

  clearTimeouts = () => {
    clearTimeout(this.timeouts?.move);
    clearTimeout(this.timeouts?.addWord);
  };

  getTimeout = () => {
    const {
      state: {
        level,
      },
    } = this;

    const min = 3600;
    const max = 400;

    const d = (min - max) / maxLevel;

    const move = min - level * d;

    return {
      move,
      addWord: move * 3,
    };
  };

  move = () => {
    const {
      state: {
        words,
      },
    } = this;

    this.timeouts!.move = setTimeout(
      this.move,
      this.getTimeout().move,
    );

    const state = {} as AreaState;

    state.words = words.map(word => {
      const modifiedWord = { ...word };

      modifiedWord.left -= this.step;

      if (modifiedWord.left <= 0) {
        this.finish(false);
      }

      return modifiedWord;
    });

    this.setState(state);
  };

  addWord = () => {
    const {
      props: {
        setCharToType,
      },
      state: {
        words,
      },
    } = this;

    this.timeouts!.addWord = setTimeout(
      this.addWord,
      this.getTimeout().addWord,
    );

    const allWords = Object.keys(this.nouns!);
    const index = _.random(0, allWords.length - 1);
    const word = allWords[index];

    delete this.nouns![word];

    words.push({
      top: this.getFreeRandomSlot()! * this.wordHeight,
      left: this.areaWidth - this.step,
      word,
    });

    const state = {
      words,
    } as AreaState;

    // nothing else is falling, so this word is the one at the front of the queue
    if (words.length === 1) {
      state.wordToType = {
        typed: null,
        last: word,
      };

      setCharToType(word[0]);
    }

    this.setState(state);
  };

  start = () => {
    const {
      props: {
        keyboard,
      },
    } = this;

    const { language } = _.find(keyboards, { name: keyboard })!;
    const { nouns } = _.find(languages, { name: language })!;

    this.nouns = _.cloneDeep(nouns);

    // from here the area is typable, and taking the focus off the button that was just pressed
    // is the surface's own doing — see `useTypingLoop`
    this.timeouts = {};

    this.move();

    this.addWord();
  };

  restart = () => {
    this.setState({
      words: [],
      result: null,
      wordToType: {
        typed: null,
        last: null,
      },
      level: 1,
      levelLimit: levelsLimits[0],
      score: 0,
    });

    this.start();
  };

  finish = (result: boolean) => {
    const { props: { processAddStatistic } } = this;

    this.clearTimeouts();

    // the end of the round writes the session, won or lost. it used to be written on every
    // keystroke past the tenth second of it, throttled to one request every two seconds; the
    // round is the unit of work and this is where it ends.
    //
    // this is also reached from a timer — a word falling off the left edge ends the round — so
    // it can fire before anything has been typed. processAddStatistic answers immediately in
    // that case rather than saving a session with no start
    processAddStatistic({ mode: 'game' });

    this.setState({
      result,
    });
  };

  getFreeRandomSlot = () => {
    const words = this.area.current!.querySelectorAll<HTMLElement>(`.${styles.word}`);

    const slots = _.range(0, this.slots);

    if (words) {
      Array.from(words).forEach(word => {
        const extremeRightEdge = word.offsetLeft + word.offsetWidth + this.step;

        if (extremeRightEdge > this.areaWidth) {
          const occupiedLine = word.offsetTop / this.wordHeight;

          _.pull(slots, occupiedLine);
        }
      });
    }

    return _.sample(slots);
  };

  // what a keystroke means here: the loop has resolved the character, and which word it is
  // being compared against is the round's business alone. nothing falling means the keystroke
  // belongs to no word — before the first one appears, and after the last one is cleared
  handleType = (char: string) => {
    const {
      props: {
        typeChar,
        setCharToType,
        addTouch,
      },
      state: {
        words,
        wordToType: {
          typed,
          last,
        },
        score,
        level,
      },
    } = this;

    if (last) {
      // the keypad lights the key that was pressed, and reddens it when the word wanted another
      typeChar(char, char !== last[0]);

      // expected first: a miss is charged to the character the word asked for, not to the one
      // that arrived in its place
      addTouch(last[0], char);

      if (char === last[0]) {
        const state = {
          wordToType: {
            typed: (typed || '') + last[0],
            last: last.substring(1),
          },
        } as AreaState;

        if (!state.wordToType.last) {
          state.wordToType.last = null;
        }

        state.score = score + 1;

        if (state.score >= this.levelsLimits[level - 1]) {
          if (state.score >= this.levelsLimits[this.maxLevel - 1]) {
            this.finish(true);
          }
          else {
            state.level = level + 1;
            state.levelLimit = this.levelsLimits[level];
          }
        }

        if (!state.wordToType.last) {
          state.wordToType = {
            typed: null,
            last: null,
          };

          if (words.length) {
            state.words = words;
            state.words.splice(0, 1);

            if (state.words.length) {
              state.wordToType.last = state.words[0].word;
            }
          }
        }

        const charToType = state.wordToType.last && state.wordToType.last[0];

        setCharToType(charToType);

        this.setState(state);
      }
    }
  };

  render() {
    const {
      state: {
        words,
        result,
        wordToType,
        score,
        level,
        levelLimit,
      },
    } = this;

    let message;

    if (_.isBoolean(result)) {
      const dataMessage = {
        ending: 'bad',
        text: 'Game over',
      };

      if (result) {
        dataMessage.ending = 'good';
        dataMessage.text = 'You win';
      }

      message = (
        <p className={classNames(styles.message, styles[dataMessage.ending])}>
          {dataMessage.text}
          <button
            type="button"
            className={styles.refresh}
            onClick={this.restart}
            aria-label="Restart"
          >
            <RotateCw />
          </button>
        </p>
      );
    }

    return (
      <>
        <div className={styles.level}>
          Level: {level}/{this.maxLevel}
          {/* the bar draws what the two numbers beside it say, and it was pinned at 0% since
              the day it was written — so a level filled up with nothing on screen moving */}
          <div className={styles.levelLine}>
            <div
              className={styles.levelPointer}
              style={{ width: `${Math.min(100, (score / levelLimit) * 100)}%` }}
            />
          </div>
          {score}/{levelLimit}
        </div>

        {message}

        {/* the area is what the round is typed into, so it is what holds the focus and what the
            veil covers — the line below only shows the word being spelled. it is typable between
            Start and game over and at no other time, which is also what takes the focus off the
            button that started it */}
        <TypingSurface
          ref={this.area}
          onType={this.handleType}
          enabled={!!this.timeouts && result === null}
          label="Game area"
          className={styles.area}
        >
          {
            this.timeouts
              ? words.map(({ top, left, word }) => (
                <span
                  key={word}
                  style={{ top, left }}
                  className={styles.word}
                >
                  {word}
                </span>
              ))
              : (
                <button
                  type="button"
                  className={`button ${styles.start}`}
                  onClick={this.start}
                >
                  Start
                </button>
              )
          }
        </TypingSurface>

        <TypingText
          typed={wordToType.typed ?? ''}
          rest={wordToType.last ?? ''}
          centred
        />

      </>
    );
  }
}

const GameArea = () => {
  const { keyboard } = useSelector(({ user }) => ({
    keyboard: user.keyboard,
  }));

  const {
    typeChar,
    setCharToType,
    addTouch,
    processAddStatistic,
  } = useActions();

  return (
    <Area
      keyboard={keyboard}
      typeChar={typeChar}
      setCharToType={setCharToType}
      addTouch={addTouch}
      processAddStatistic={processAddStatistic}
    />
  );
};

export default GameArea;
