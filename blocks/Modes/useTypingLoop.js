import { useCallback, useEffect, useRef } from 'react';

import { useActions } from 'ReduxUtils/react';
import { closestEl, normalizeString } from 'Utils';

// the typing loop every mode shares, and what `Modes/ContentArea` was until a base class
// stopped being an option: a class cannot call a hook, and the modes that extended it are
// function components now.
//
// `typeChar` is an argument rather than something read from the store, because which
// action owns the loop is the mode's own decision — `typeSyllableMode`, `typeTextMode`,
// or the plain `typeChar` for Game and Race, which compare the character themselves.
//
// `attach` says who owns the listeners. Syllable and Text listen for as long as they are
// mounted, so the hook does it; Game listens only between Start and game over, and puts a
// wrapper of its own in front of the keypress, so it attaches the handlers itself
const useTypingLoop = (typeChar, { attach = true } = {}) => {
  const { setStartTypingTime, zeroingStatic } = useActions();

  // the first keystroke of a mount starts the clock and no later one moves it. this was
  // an `_.once` built in the constructor, and the ref gives it the same lifetime
  const started = useRef(false);

  const startTyping = useCallback(() => {
    if (started.current) {
      return;
    }

    started.current = true;

    setStartTypingTime(Date.now());
  }, [setStartTypingTime]);

  const keyDownHandler = useCallback(e => {
    // space only, so that it scrolls nothing
    if (closestEl(e.target, '.drop-down') || e.which !== 32) {
      return;
    }

    e.preventDefault();

    startTyping();

    typeChar(String.fromCharCode(e.which));
  }, [startTyping, typeChar]);

  const keyPressHandler = useCallback(e => {
    if (closestEl(e.target, '.drop-down') || e.which === 32) {
      return false;
    }

    startTyping();

    // Enter arrives as \r, while a line break inside a text is stored as \n
    const char = normalizeString(String.fromCharCode(e.which));

    typeChar(char);

    // Game compares the character against the word it is showing
    return char;
  }, [startTyping, typeChar]);

  useEffect(() => {
    if (!attach) {
      return undefined;
    }

    document.addEventListener('keydown', keyDownHandler);
    document.addEventListener('keypress', keyPressHandler);

    return () => {
      document.removeEventListener('keydown', keyDownHandler);
      document.removeEventListener('keypress', keyPressHandler);
    };
  }, [attach, keyDownHandler, keyPressHandler]);

  // leaving a mode without this carries the finished session's hits and typos into
  // whatever mode is opened next
  useEffect(() => () => zeroingStatic(), [zeroingStatic]);

  return { keyDownHandler, keyPressHandler };
};

export default useTypingLoop;
