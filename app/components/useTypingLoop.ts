import { useCallback, useEffect, useRef, useState } from 'react';

import { useActions } from 'store/react';
import { normalizeString } from 'utils';

import type { RefObject } from 'react';

type TypeChar = (character: string) => void;

interface TypingLoopOptions {
  attach?: boolean;
}

// what the line needs to be typed into: the element the listeners are on, and whether it holds
// focus. `TypingText` takes it whole — the ref to be focusable, the flag to say it is not
export interface TypingSurface {
  ref: RefObject<HTMLDivElement | null>;
  active: boolean;
}

// a keystroke meant for something else. Enter activates the line, but not while it is being
// pressed on a control that answers to it — a button, a link, a field, the settings panel
const elsewhere = (target: EventTarget | null) => !(target instanceof Element)
  || !!target.closest('a, button, input, textarea, select, [contenteditable], .drop-down');

// both handlers are attached to `document`, so what arrives is a DOM event rather than
// react's synthetic one — but Game hands its keypress a react event instead, so only the
// three members the loop actually reads are named. `which` is deprecated and is what this
// has always read: it is the one property that reports the *character* on a keypress
interface TypingEvent {
  target: EventTarget | null;
  which: number;
  preventDefault: () => void;
}

// the typing loop every mode shares, and what `Modes/ContentArea` was until a base class
// stopped being an option: a class cannot call a hook, and the modes that extended it are
// function components now.
//
// `typeChar` is an argument rather than something read from the store, because which
// action owns the loop is the mode's own decision — `typeLearnMode`, `typePracticeMode`,
// or the plain `typeChar` for Game and Race, which compare the character themselves.
//
// `attach` says who owns the listeners. Learn and Practice listen for as long as they are
// mounted, so the hook does it; Game listens only between Start and game over, and puts a
// wrapper of its own in front of the keypress, so it attaches the handlers itself.
//
// what the hook attaches goes on the *line*, not on `document`: a keystroke is only typing
// while the line has focus, so a visitor filling in a form or reading with the keyboard is not
// silently drilling a lesson. `surface` is how the line says which element that is and whether
// it holds focus — see `components/TypingText`, which draws the veil for the times it does not
const useTypingLoop = (typeChar: TypeChar, { attach = true }: TypingLoopOptions = {}) => {
  const { setStartTypingTime, zeroingStatic } = useActions();

  const surface = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);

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

  const keyDownHandler = useCallback((e: TypingEvent) => {
    // space only, so that it scrolls nothing
    if ((e.target as Element).closest('.drop-down') || e.which !== 32) {
      return;
    }

    e.preventDefault();

    startTyping();

    typeChar(String.fromCharCode(e.which));
  }, [startTyping, typeChar]);

  const keyPressHandler = useCallback((e: TypingEvent) => {
    if ((e.target as Element).closest('.drop-down') || e.which === 32) {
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
    const element = surface.current;

    if (!attach || !element) {
      return undefined;
    }

    const focused = () => setActive(true);
    const blurred = () => setActive(false);

    element.addEventListener('keydown', keyDownHandler);
    element.addEventListener('keypress', keyPressHandler);
    element.addEventListener('focus', focused);
    element.addEventListener('blur', blurred);

    return () => {
      element.removeEventListener('keydown', keyDownHandler);
      element.removeEventListener('keypress', keyPressHandler);
      element.removeEventListener('focus', focused);
      element.removeEventListener('blur', blurred);
    };
  }, [attach, keyDownHandler, keyPressHandler]);

  // the other half of the veil's offer: a click focuses the line by itself, and this is what
  // makes Enter do it too, so the keyboard alone gets back to typing. it listens only while the
  // line is idle, and the Enter that activates never reaches the lesson — the line has no focus
  // at that moment, so the keypress goes nowhere near it
  useEffect(() => {
    if (!attach || active) {
      return undefined;
    }

    const activate = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || elsewhere(e.target)) {
        return;
      }

      e.preventDefault();

      surface.current?.focus();
    };

    document.addEventListener('keydown', activate);

    return () => document.removeEventListener('keydown', activate);
  }, [attach, active]);

  // leaving a mode without this carries the finished session's hits and typos into
  // whatever mode is opened next
  useEffect(() => () => zeroingStatic(), [zeroingStatic]);

  return { keyDownHandler, keyPressHandler, surface: { ref: surface, active } };
};

export default useTypingLoop;
