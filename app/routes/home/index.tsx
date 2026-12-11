import { useEffect, useRef } from 'react';

import { copy, pageMeta } from 'constants/meta';
import { useActions, useLearnActions, useSelector } from 'store/react';
import { tipFor } from 'store/slices/modes/learn';
import { adviceAt, quoteAt } from 'constants/tips';
import Actions from 'components/TypingActions';
import Keypad from 'components/Keypad';
import ModeHead from 'components/ModeHead';
import TypingText from 'components/TypingText';
import Advice from './Advice';
import Metrics from './Metrics';
import NewLetter from './NewLetter';
import Progress from './Progress';

import type { Route } from './+types/index';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.home);

// the learn mode, and the page `/` answers with: the first thing a visitor sees is the lesson
// they are on, rather than a grid of tiles asking them to choose one
const Learn = () => {
  const {
    level, letters, tip, note, typed, rest, keyboard,
  } = useSelector(({ learn, user }) => ({
    level: learn.level,
    letters: learn.letters,
    tip: tipFor(learn),
    note: learn.lesson.note,
    typed: learn.lesson.typed,
    rest: learn.lesson.rest,
    keyboard: user.keyboard,
  }));

  const {
    typeCharacter, updateCharToType, startNewLesson, discountAway,
  } = useLearnActions();

  const { setGlobalMessage } = useActions();

  // a lesson that is not words says so as it opens, in the toast that takes itself away — so a
  // line of `ed ed ed` is never a surprise. said here rather than when the lesson is built,
  // because every page's render builds one and only this page should speak for it
  const fresh = typed === '';

  useEffect(() => {
    if (fresh && note) {
      setGlobalMessage(note);
    }
  }, [fresh, note, setGlobalMessage]);

  // the lesson in hand was built for the layout that was active when it was built, and its
  // letters are that language's. changing the layout is the one thing that invalidates it —
  // the ref is what keeps this from throwing away the lesson the server rendered
  const lastKeyboard = useRef(keyboard);

  useEffect(() => {
    if (lastKeyboard.current === keyboard) {
      return;
    }

    lastKeyboard.current = keyboard;

    startNewLesson();
  }, [keyboard, startNewLesson]);

  // the keypad has to light the character the lesson is waiting for — before the first
  // keystroke, and after every one that lands
  useEffect(() => {
    updateCharToType();
  }, [typed, rest, updateCharToType]);

  return (
    <>
      {/* no tagline: anything about starting out ("five letters, then one at a time") stops
          being true at level three, and the row of caps below says the same thing more
          precisely — how much is open, how much is left, how each letter is going */}
      <ModeHead name="Learn" aside={<Advice>{adviceAt(tip)}</Advice>} />

      <Actions statistic={<Metrics />} />

      {/* the design's order, and it is the order the page is read in: how the last lesson
          went, which letters that leaves you working on, then the line those letters spell.
          the block used to sit under the keyboard, where the progress it reports was two
          screenfuls away from the lesson that had just moved it */}
      <Progress level={level} letters={letters} />

      {/* only english ships a word list, so a russian layout has nothing real to type. saying
          so is better than drilling letters that spell nothing in the language being typed */}
      <TypingText
        typed={typed}
        rest={rest}
        onType={typeCharacter}
        onAway={discountAway}
        veilNote={quoteAt(tip)}
      >
        The learn mode is English only for now — switch the layout in Options to use it.
      </TypingText>

      <Keypad />

      <NewLetter />
    </>
  );
};

export default Learn;
