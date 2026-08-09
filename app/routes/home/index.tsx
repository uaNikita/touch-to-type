import { useEffect, useRef } from 'react';

import { copy, pageMeta } from 'constants/meta';
import { useActions, useSelector } from 'store/react';
import useTypingLoop from 'components/useTypingLoop';
import Actions from 'components/TypingActions';
import Keypad from 'components/Keypad';
import TypingText from 'components/TypingText';
import Metrics from './Metrics';
import Progress from './Progress';

import type { Route } from './+types/index';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.home);

// the learn mode, and the page `/` answers with: the first thing a visitor sees is the lesson
// they are on, rather than a grid of tiles asking them to choose one
const Learn = () => {
  const {
    level, letters, typed, rest, keyboard,
  } = useSelector(({ learn, user }) => ({
    level: learn.level,
    letters: learn.letters,
    typed: learn.lesson.typed,
    rest: learn.lesson.rest,
    keyboard: user.keyboard,
  }));

  const {
    typeLearnMode, updateLearnCharToType, setCurrentLesson, generateLearnLessonForLevel,
  } = useActions();

  const { surface } = useTypingLoop(typeLearnMode);

  // the lesson in hand was built for the layout that was active when it was built, and its
  // letters are that language's. changing the layout is the one thing that invalidates it —
  // the ref is what keeps this from throwing away the lesson the server rendered
  const lastKeyboard = useRef(keyboard);

  useEffect(() => {
    if (lastKeyboard.current === keyboard) {
      return;
    }

    lastKeyboard.current = keyboard;

    setCurrentLesson(generateLearnLessonForLevel());
  }, [keyboard, setCurrentLesson, generateLearnLessonForLevel]);

  // the keypad has to light the character the lesson is waiting for — before the first
  // keystroke, and after every one that lands
  useEffect(() => {
    updateLearnCharToType();
  }, [typed, rest, updateLearnCharToType]);

  return (
    <>
      <Actions statistic={<Metrics />} />

      {/* the design's order, and it is the order the page is read in: how the last lesson
          went, which letters that leaves you working on, then the line those letters spell.
          the block used to sit under the keyboard, where the progress it reports was two
          screenfuls away from the lesson that had just moved it */}
      <Progress level={level} letters={letters} />

      {/* only english ships a word list, so a russian layout has nothing real to type. saying
          so is better than drilling letters that spell nothing in the language being typed */}
      <TypingText typed={typed} rest={rest} surface={surface}>
        The learn mode is English only for now — switch the layout in Options to use it.
      </TypingText>

      <Keypad />
    </>
  );
};

export default Learn;
