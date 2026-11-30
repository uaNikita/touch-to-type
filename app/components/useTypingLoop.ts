import { useCallback, useEffect, useRef, useState } from 'react';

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
// marks when it is passed `typingChrome`. they are the settings of the very thing being typed,
// so the focus going there is not the focus being lost. only the line's own panel is marked:
// the keyboard's gear is a column away and takes the keystrokes with it like anything else,
// so leaving for that one does draw the veil
const CHROME = '[data-typing-chrome]';

interface TypingLoopOptions {
  // whether the surface takes keystrokes at all. a race before the countdown ends is on
  // screen with nothing to type into it yet
  enabled?: boolean;
  // what a screen reader calls the box
  label?: string;
  // what to do with time the surface was not listening for. the default moves the session's
  // clock and nothing else, which is exactly right for a surface with no run clock of its own
  // — Race's is the server's `startedAt`. a mode that keeps one passes its own handler, which
  // moves both: Learn and Practice each own a `discountAway` that does exactly that
  onAway?: (ms: number) => void;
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
// this is why a button may sit inside a surface without Enter typing a newline on its way to
// pressing it
const elsewhere = (target: EventTarget | null) => !(target instanceof Element)
  || !!target.closest('a, button, input, textarea, select, [contenteditable], .drop-down');

// a field the keystroke is being written into. narrower than `elsewhere` on purpose: a button
// answers to two keys, where these answer to every one of them
const editable = (target: EventTarget | null) => !(target instanceof Element)
  || !!target.closest('input, textarea, select, [contenteditable]');

// the four fields a keystroke is read through, which a native event and a React one both have.
// the loop reads keystrokes from its own element and, while the settings beside the line hold
// the focus, from the document — so the reading has to be the same one in both places
type Keystroke = Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'repeat'>;

// what a keystroke types, or nothing at all. `e.key` is the character the visitor's layout
// produces, which is what a typing tutor is asking about — it replaced `e.which` on a
// `keypress`, both deprecated, and both of which report a code point that a dead key, an IME
// and every non-latin layout have no honest answer for.
//
// a key that is not a character is the whole of what is left out: Shift, Tab, the arrows, and
// for now Backspace and Escape, which nothing here has asked for yet
const characterOf = (e: Keystroke) => {
  // a shortcut is not typing. AltGr arrives as ctrl+alt on windows and does type, which is why
  // ctrl alone is what disqualifies a keystroke
  if (e.metaKey || (e.ctrlKey && !e.altKey)) {
    return null;
  }

  // a held key repeats by itself, and none of those presses is one the visitor made: counted,
  // a wrong key held down for a second was thirty typos
  if (e.repeat) {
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
// *means* is the mode's own decision — Learn's `typeCharacter`, Practice's, or Race's own
// handler, which compares the character against the shared text itself.
//
// **A keystroke is only typing while the surface has focus.** Nothing is attached to
// `document` but the Enter that focuses it back, so a visitor filling in a form or reading
// with the keyboard is never silently drilling a lesson
const useTypingLoop = (
  onType?: OnType,
  { enabled = true, label = 'Typing area', onAway }: TypingLoopOptions = {},
) => {
  const { setStartTypingTime, clearSessionStatistic, discountAwayTime } = useActions();

  const away = onAway ?? discountAwayTime;

  // the element's only ref. it was an option once, for a caller that had to measure the box —
  // the flying-words game placed its words against it, and that mode is gone
  const surface = useRef<HTMLDivElement>(null);

  // four states, not two. `null` is a surface the focus has never been in, which is what a
  // render — server or first client — is looking at. `chrome` is the settings beside the line:
  // that panel is this box's own furniture, and a visitor adjusting it has not given up on
  // typing. only `out`, a surface left for something else, has anything for the veil to say
  const [focus, setFocus] = useState<FocusState>(null);
  const active = focus === 'in';

  // a surface with nothing behind it is drawn, not typed into — the preview on the options
  // page is one. it is focusable all the same, so `enabled` never moves the tab order
  const typable = !!onType && enabled;

  // when the focus left for something that is not this box's own settings, and so when the
  // clocks stopped. a ref rather than state: nothing renders differently for it, and the focus
  // coming back has to read the moment it left rather than a render's worth of it
  const leftAt = useRef<number | null>(null);

  // every keystroke says so and the store keeps the first one — the once-ness cannot live here,
  // because a mount outlives a run: practice zeroes the statistic on each new passage, so a
  // latch with this lifetime would leave every passage after the first with no clock at all
  const startTyping = useCallback(() => setStartTypingTime(Date.now()), [setStartTypingTime]);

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
      onFocus: () => {
        if (leftAt.current !== null) {
          away(Date.now() - leftAt.current);

          leftAt.current = null;
        }

        setFocus('in');
      },
      onBlur: (e: ReactFocusEvent<HTMLDivElement>) => {
        const chrome = !!e.relatedTarget?.closest(CHROME);

        // the settings beside the line are a place a keystroke still types, so the clocks keep
        // running for them. everywhere else the box has stopped listening, and time it was not
        // listening for is not time anybody spent typing — a window switch blurs the element
        // too, so this covers leaving the tab as much as clicking away
        if (!chrome) {
          leftAt.current = Date.now();
        }

        setFocus(chrome ? 'chrome' : 'out');
      },
    }),
  };

  // the two ways back into typing that the surface's own handler cannot hear, because in both
  // of them the focus is somewhere else. it listens only while the surface is idle.
  //
  // Enter is the veil's own offer, so that the keyboard alone gets back to typing. it never
  // reaches the lesson — the surface has no focus at the moment it fires.
  //
  // a character is the other, and it is what makes the settings beside the line typable rather
  // than only unveiled: the panel is this box's own furniture, so pressing a letter in it means
  // the visitor is typing again rather than still adjusting. the focus comes back with the
  // keystroke, so only the first one is ever caught here — everything after it lands on the
  // surface as usual, spaces included
  useEffect(() => {
    if (!typable || active) {
      return undefined;
    }

    const resume = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !elsewhere(e.target)) {
        e.preventDefault();

        surface.current?.focus();

        return;
      }

      if (focus !== 'chrome' || editable(e.target)) {
        return;
      }

      const character = characterOf(e);

      // Enter and Space are how a keyboard reaches the buttons in that panel, and a key cannot
      // belong to both. everything else there answers to no key at all
      if (!character || character === '\n' || character === ' ') {
        return;
      }

      surface.current?.focus();

      startTyping();

      onType?.(character);
    };

    document.addEventListener('keydown', resume);

    return () => document.removeEventListener('keydown', resume);
  }, [typable, active, surface, focus, onType, startTyping]);

  // being typable takes the focus, whether that is the countdown ending in Race or a lesson
  // simply being on screen. opening one is the whole of asking to type, so making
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

    return () => clearSessionStatistic();
  }, [typing, clearSessionStatistic]);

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
