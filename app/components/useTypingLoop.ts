import { useEffect, useRef, useState } from 'react';

import { useActions } from 'store/react';

import type {
  AriaRole,
  FocusEvent as ReactFocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
  RefObject,
} from 'react';

type OnType = (character: string) => void;

type FocusState = null | 'in' | 'chrome' | 'out';

// the gear beside the surface and the panel it opens, which `components/ContextualSettings`
// marks. they are the settings of the very thing being typed, so the focus going there is not
// the focus being lost
const CHROME = '[data-typing-chrome]';

interface TypingLoopOptions {
  // whether the surface takes keystrokes at all. Game before Start and Race before the
  // countdown ends are both on screen with nothing to type into them yet
  enabled?: boolean;
  // what a screen reader calls the box. every mode's is a line of text except Game's, which
  // is the play area the words fall across
  label?: string;
  // the element, for a caller that has to measure it — Game places its falling words against
  // the area's own box. the loop makes one of its own when nobody asks
  ref?: RefObject<HTMLDivElement | null>;
}

// everything the element that takes the typing needs, ready to be spread onto it. nothing here
// touches the dom to attach a listener: React's own props are what the surface is wired with,
// and `components/TypingSurface` is the only thing that spreads them.
//
// all but the ref are absent when there is nothing to type into — a box that takes no
// keystrokes has no business in the tab order or in a screen reader's widget list
interface SurfaceProps {
  ref: RefObject<HTMLDivElement | null>;
  tabIndex?: number;
  role?: AriaRole;
  'aria-label'?: string;
  onKeyDown?: (e: ReactKeyboardEvent<HTMLDivElement>) => void;
  onFocus?: () => void;
  onBlur?: (e: ReactFocusEvent<HTMLDivElement>) => void;
}

// a keystroke meant for something else: a control that answers to it, or the settings panel.
// this is why the Start button can sit inside Game's play area without Enter typing a newline
// on its way to pressing it
const elsewhere = (target: EventTarget | null) => !(target instanceof Element)
  || !!target.closest('a, button, input, textarea, select, [contenteditable], .drop-down');

// what a keystroke types, or nothing at all. `e.key` is the character the visitor's layout
// produces, which is what a typing tutor is asking about — it replaced `e.which` on a
// `keypress`, both deprecated, and both of which report a code point that a dead key, an IME
// and every non-latin layout have no honest answer for.
//
// a key that is not a character is the whole of what is left out: Shift, Tab, the arrows, and
// for now Backspace and Escape, which nothing here has asked for yet
const characterOf = (e: ReactKeyboardEvent<HTMLDivElement>) => {
  // a shortcut is not typing. AltGr arrives as ctrl+alt on windows and does type, which is why
  // ctrl alone is what disqualifies a keystroke
  if (e.metaKey || (e.ctrlKey && !e.altKey)) {
    return null;
  }

  // a line break inside a text is stored as \n, and Enter says 'Enter'
  if (e.key === 'Enter') {
    return '\n';
  }

  return e.key.length === 1 ? e.key : null;
};

// the typing loop every mode shares, and what `Modes/ContentArea` was until a base class
// stopped being an option: a class cannot call a hook, and the modes that extended it are
// function components now.
//
// `onType` is an argument rather than something read from the store, because what a keystroke
// *means* is the mode's own decision — `typeLearnMode`, `typePracticeMode`, or the plain
// `typeChar` for Game and Race, which compare the character themselves.
//
// **A keystroke is only typing while the surface has focus.** Nothing is attached to
// `document` but the Enter that focuses it back, so a visitor filling in a form or reading
// with the keyboard is never silently drilling a lesson
const useTypingLoop = (
  onType?: OnType,
  { enabled = true, label = 'Typing area', ref }: TypingLoopOptions = {},
) => {
  const { setStartTypingTime, zeroingStatic } = useActions();

  const own = useRef<HTMLDivElement>(null);
  const surface = ref ?? own;

  // four states, not two. `null` is a surface the focus has never been in, which is what a
  // render — server or first client — is looking at. `chrome` is the settings beside the line:
  // that panel is this box's own furniture, and a visitor adjusting it has not given up on
  // typing. only `out`, a surface left for something else, has anything for the veil to say
  const [focus, setFocus] = useState<FocusState>(null);
  const active = focus === 'in';

  // a surface with nothing behind it is drawn, not typed into — the preview on the options
  // page is one. it is focusable all the same, so `enabled` never moves the tab order
  const typable = !!onType && enabled;

  // the first keystroke of a mount starts the clock and no later one moves it. this was
  // an `_.once` built in the constructor, and the ref gives it the same lifetime
  const started = useRef(false);

  const startTyping = () => {
    if (started.current) {
      return;
    }

    started.current = true;

    setStartTypingTime(Date.now());
  };

  const keyDownHandler = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!onType || !enabled || elsewhere(e.target)) {
      return;
    }

    const character = characterOf(e);

    if (!character) {
      return;
    }

    // space would scroll the page out from under the line
    if (character === ' ') {
      e.preventDefault();
    }

    startTyping();

    onType(character);
  };

  const surfaceProps: SurfaceProps = {
    ref: surface,
    ...(onType && {
      // it stays focusable while `enabled` is false, so a countdown ending never moves the tab
      // order under the visitor
      tabIndex: 0,
      // every key belongs to the drill, which is exactly what this role asks a screen reader to
      // assume. a real input would bring an editing caret and announce a value that is not one
      role: 'application' as AriaRole,
      'aria-label': label,
      onKeyDown: keyDownHandler,
      onFocus: () => setFocus('in'),
      onBlur: (e: ReactFocusEvent<HTMLDivElement>) => (
        setFocus(e.relatedTarget?.closest(CHROME) ? 'chrome' : 'out')
      ),
    }),
  };

  // the other half of the veil's offer: a click focuses the surface by itself, and this is what
  // makes Enter do it too, so the keyboard alone gets back to typing. it listens only while the
  // surface is idle, and the Enter that activates never reaches the lesson — the surface has no
  // focus at that moment, so its own handler is nowhere near the event
  useEffect(() => {
    if (!typable || active) {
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
  }, [typable, active, surface]);

  // being typable takes the focus, whether that is the countdown ending in Race, Start in Game,
  // or a lesson simply being on screen. opening one is the whole of asking to type, so making
  // the visitor click first only bought them a keystroke that went nowhere.
  //
  // `preventScroll` is what the objection to focusing on load was really about: without it the
  // browser drags the surface to the top of the window as the page settles, under the header on
  // a short one. the focus is worth having; the jump is not
  const wasTypable = useRef(false);

  useEffect(() => {
    if (typable && !wasTypable.current) {
      surface.current?.focus({ preventScroll: true });
    }

    wasTypable.current = typable;
  }, [typable, surface]);

  // leaving a mode without this carries the finished session's hits and typos into
  // whatever mode is opened next
  const typing = !!onType;

  useEffect(() => {
    if (!typing) {
      return undefined;
    }

    return () => zeroingStatic();
  }, [typing, zeroingStatic]);

  return {
    surfaceProps,
    // the veil explains why typing is not landing, so a surface that has been *left* is the
    // whole of what it is for. a surface that has never held the focus is one the effect above
    // is about to hand it to, and saying "click to activate" over a lesson that is already
    // waiting for the first keystroke is the confusing half of what it used to say — it was in
    // the server markup of every page load, since focus is a browser fact and a render has none
    veiled: typable && focus === 'out',
  };
};

export default useTypingLoop;
