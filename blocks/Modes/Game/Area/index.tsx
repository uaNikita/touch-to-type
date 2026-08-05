import React, { Component } from 'react';
import _ from 'lodash';

import { useActions, useSelector } from 'store/react';
import type { StoreActions } from 'store/types';
import { keyboards, languages } from 'constants/languages';
import type { Nouns } from 'constants/languages/types';

import { copy, pageMeta } from 'constants/meta';
import PureString from 'blocks/PureString';
import useTypingLoop from '../../useTypingLoop';

import type { Route } from './+types/index';

import styles from './game-area.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.game);

const maxLevel = 20;

const levelsLimits = [3];
// const levelsLimits = [30];

for (let i = 1; i < maxLevel; i += 1) {
  levelsLimits.push(Math.round(levelsLimits[i - 1] * 1.2));
}

// the loop hands its two handlers back rather than attaching them, and the round takes
// them as props — this is where their shape comes from
type TypingHandlers = ReturnType<typeof useTypingLoop>;

interface AreaProps {
  keyboard: string;
  setCharToType: StoreActions['setCharToType'];
  addTouch: StoreActions['addTouch'];
  processAddStatistic: StoreActions['processAddStatistic'];
  keyDownHandler: TypingHandlers['keyDownHandler'];
  keyPressHandler: TypingHandlers['keyPressHandler'];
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
  area = React.createRef<HTMLParagraphElement>();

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

  componentWillUnmount = () => {
    this.removeListeners();
  };

  addListeners = () => {
    const {
      props: {
        keyDownHandler,
      },
    } = this;

    document.addEventListener('keydown', keyDownHandler);
    document.addEventListener('keypress', this.keyPressHandlerModified);
  };

  removeListeners = () => {
    const {
      props: {
        keyDownHandler,
      },
    } = this;

    document.removeEventListener('keydown', keyDownHandler);
    document.removeEventListener('keypress', this.keyPressHandlerModified);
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

    // if it is first word we need add it for typing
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

    this.addListeners();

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

    this.removeListeners();

    clearTimeout(this.timeouts!.move);
    clearTimeout(this.timeouts!.addWord);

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

  keyPressHandlerModified = (...args: Parameters<TypingHandlers['keyPressHandler']>) => {
    const {
      props: {
        keyPressHandler,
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
      const char = keyPressHandler(...args);

      // the loop answers false for the events it ignores — space, and anything from inside a
      // drop-down. those used to fall through to the else below and be counted as typos
      if (char === false) {
        return;
      }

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
        <p className={`${styles.message} ${styles[`message_${dataMessage.ending}`]}`}>
          {dataMessage.text}
          <button
            type="button"
            className={`fas fa-redo-alt ${styles.refresh}`}
            onClick={this.restart}
            aria-label="Restart"
          />
        </p>
      );
    }

    return (
      <>
        <div className={styles.level}>
          Level: {level}/{this.maxLevel}
          <div className={styles['level-line']}>
            <div className={styles['level-pointer']} style={{ width: '0%' }} />
          </div>
          {score}/{levelLimit}
        </div>

        {message}

        <p className={styles.area} ref={this.area}>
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
        </p>

        <p className={styles['type-word']}>
          <PureString
            className={styles.typed}
            string={wordToType.typed ?? undefined}
            hiddenChars
          />
          <span className="cursor" />
          <PureString
            string={wordToType.last ?? undefined}
            hiddenChars
          />
        </p>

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

  // the round owns the listeners — they exist between Start and game over, and the
  // keypress goes through a wrapper that knows which word is falling — so the loop hands
  // its handlers back instead of attaching them
  const { keyDownHandler, keyPressHandler } = useTypingLoop(typeChar, { attach: false });

  return (
    <Area
      keyboard={keyboard}
      setCharToType={setCharToType}
      addTouch={addTouch}
      processAddStatistic={processAddStatistic}
      keyDownHandler={keyDownHandler}
      keyPressHandler={keyPressHandler}
    />
  );
};

export default GameArea;
