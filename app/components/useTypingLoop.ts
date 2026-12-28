import { useEffect, useRef, useState } from 'react';

import { useMainActions, useSelector } from 'store/react';
import { shiftFor } from 'utils';

import type { ShiftSide } from 'utils';
import type {
  AriaRole,
  FocusEvent as ReactFocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
  RefObject,
} from 'react';

type OnType = (character: string) => void;

type FocusState = null | 'in' | 'chrome' | 'out';

// why a keystroke was turned away rather than typed, which the surface puts into words over the
// line. both are a keystroke made the wrong way rather than a wrong key, so neither is a typo
export type Notice =
  | { kind: 'capsLock' }
  | { kind: 'shift'; side: ShiftSide; character: string };

// one object, so that setting it again on every keystroke while Caps Lock stays on is no change
const CAPS_LOCK: Notice = { kind: 'capsLock' };

const SHIFT_SIDES: Partial<Record<string, ShiftSide>> = { ShiftLeft: 'left', ShiftRight: 'right' };

// the gear beside the surface and the panel it opens, which `components/ContextualSettings` marks
// when it is passed `typingChrome`: the settings of the very thing being typed, so the focus
// going there is not the focus being lost. the keyboard's own panel is not marked, and leaving
// for it does draw the veil
const CHROME = '[data-typing-chrome]';

interface TypingLoopOptions {
  // whether the surface takes keystrokes yet
  enabled?: boolean;
  // what a screen reader calls the box
  label?: string;
}

// what the element that takes the typing needs, ready to be spread onto it. all but the ref are
// absent when there is nothing to type into: a box that takes no keystrokes has no business in the
// tab order or in a screen reader's widget list
interface SurfaceProps {
  ref: RefObject<HTMLDivElement | null>;
  tabIndex?: number;
  role?: AriaRole;
  'aria-label'?: string;
  onKeyDown?: (e: ReactKeyboardEvent<HTMLDivElement>) => void;
  onKeyUp?: (e: ReactKeyboardEvent<HTMLDivElement>) => void;
  onFocus?: () => void;
  onBlur?: (e: ReactFocusEvent<HTMLDivElement>) => void;
}

// a keystroke meant for something else: a control that answers to it, or the settings panel. so a
// button may sit inside a surface without Enter typing a newline on its way to pressing it
const elsewhere = (target: EventTarget | null) => !(target instanceof Element)
  || !!target.closest('a, button, input, textarea, select, [contenteditable], .drop-down');

// a field the keystroke is being written into. narrower than `elsewhere` on purpose: a button
// answers to two keys, where these answer to every one of them
const editable = (target: EventTarget | null) => !(target instanceof Element)
  || !!target.closest('input, textarea, select, [contenteditable]');

// the fields a keystroke is read through, which a native event and a React one both have: the
// loop reads keystrokes from its own element and, while the settings beside the line hold the
// focus, from the document
type Keystroke = Pick<
  KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'repeat' | 'shiftKey' | 'getModifierState'
>;

// what a keystroke types, or nothing at all. `e.key` is the character the visitor's
// layout produces, which `e.which` on a `keypress` cannot say for a dead key, an
// IME or a non-latin layout.
//
// a key that is not a character is left out: Shift, Tab, the arrows, and for now Backspace and
// Escape, which nothing here has asked for yet
const characterOf = (e: Keystroke) => {
  // a shortcut is not typing. AltGr arrives as ctrl+alt on windows and does type, which is why only
  // ctrl without alt disqualifies a keystroke
  if (e.metaKey || (e.ctrlKey && !e.altKey)) {
    return null;
  }

  // a held key repeats by itself: counted, a wrong key held down for a second would be thirty typos
  if (e.repeat) {
    return null;
  }

  // a line break inside a text is stored as \n, and Enter says 'Enter'
  if (e.key === 'Enter') {
    return '\n';
  }

  return e.key.length === 1 ? e.key : null;
};

// a character is the line's rather than the browser's: space would scroll the page out from under
// it, and firefox opens its quick find on ' and / and takes the focus along. alt stays the
// browser's, since on windows alt with a letter is a menu
const keepFromBrowser = (e: Pick<KeyboardEvent, 'altKey' | 'preventDefault'>) => {
  if (!e.altKey) {
    e.preventDefault();
  }
};

// the typing loop every mode shares. `onType` is an argument rather than something read from the
// store, because what a keystroke *means* is the mode's own decision.
//
// **a keystroke is only typing while the surface has focus.** nothing is attached to `document` but
// the ways back into it and the Space that would scroll a line not open yet, so a visitor filling
// in a form or reading with the keyboard is never silently drilling a lesson
const useTypingLoop = (
  onType?: OnType,
  { enabled = true, label = 'Typing area' }: TypingLoopOptions = {},
) => {
  const { clearSessionStatistic, discountAwayTime } = useMainActions();

  // the element's only ref: nothing outside the loop measures the box
  const surface = useRef<HTMLDivElement>(null);

  // `null` is a surface the focus has never been in, which is what a render, server or first
  // client, is looking at. `chrome` is the settings beside the line, whose visitor has not given up
  // on typing. only `out`, a surface left for something else, has anything for the veil to say
  const [focus, setFocus] = useState<FocusState>(null);
  const active = focus === 'in';

  // a surface with nothing behind it is drawn, not typed into: the settings page's preview is one
  const typable = !!onType && enabled;

  // when the focus left for something that is not this box's own settings, and so when the clocks
  // stopped. a ref, since nothing renders differently for it
  const leftAt = useRef<number | null>(null);

  const keys = useSelector(({ main }) => main.keys);

  const [notice, setNotice] = useState<Notice | null>(null);

  // which Shift keys are down, as their own keydown and keyup said. `shiftKey` on a keystroke
  // says only that one is, and the rule below is about which
  const shifts = useRef(new Set<ShiftSide>());

  // keeps up with the two modifiers the rule below reads. every key event reports both, the
  // Caps Lock key's own included
  const watchModifiers = (e: ReactKeyboardEvent<HTMLDivElement>, down: boolean) => {
    // a Shift let go of while the focus was elsewhere never sent its keyup here
    if (!e.shiftKey) {
      shifts.current.clear();
    }

    const side = SHIFT_SIDES[e.code];

    if (side && down) {
      shifts.current.add(side);
    }
    else if (side) {
      shifts.current.delete(side);
    }

    const capsLock = e.getModifierState('CapsLock');

    setNotice(current => {
      if (capsLock) {
        return CAPS_LOCK;
      }

      return current?.kind === 'capsLock' ? null : current;
    });
  };

  // a keystroke made the wrong way rather than a wrong key. it is turned away before the mode hears
  // of it, so it moves nothing, and the notice says what to do instead.
  //
  // Caps Lock flips the case of every letter, so while it is on nothing types at all: letting a
  // digit through would only make the next letter's refusal look random. a character that takes
  // Shift needs the one on the other hand from its key, unless no Shift was seen going down (sticky
  // keys, or one held since before the focus arrived), which leaves nothing to judge
  const refusalOf = (e: Keystroke, character: string): Notice | null => {
    if (e.getModifierState('CapsLock')) {
      return CAPS_LOCK;
    }

    const side = shiftFor(keys, character);
    const held = shifts.current;

    if (!side || !held.size || held.has(side)) {
      return null;
    }

    return { kind: 'shift', side, character };
  };

  const keyDownHandler = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    watchModifiers(e, true);

    if (!onType || elsewhere(e.target)) {
      return;
    }

    // a held space types once, and its repeats would scroll the page all the same
    if (e.key === ' ') {
      keepFromBrowser(e);
    }

    const character = characterOf(e);

    if (!character) {
      return;
    }

    keepFromBrowser(e);

    if (!enabled) {
      return;
    }

    const refusal = refusalOf(e, character);

    setNotice(refusal);

    if (refusal) {
      return;
    }

    onType(character);
  };

  const surfaceProps: SurfaceProps = {
    ref: surface,
    ...(onType && {
      // it stays focusable while `enabled` is false, so a countdown ending never moves the
      // tab order under the visitor
      tabIndex: 0,
      // every key belongs to the drill, which is what this role asks a screen reader to assume. a
      // real input would bring an editing caret and announce a value that is not one
      role: 'application' as AriaRole,
      'aria-label': label,
      onKeyDown: keyDownHandler,
      onKeyUp: (e: ReactKeyboardEvent<HTMLDivElement>) => watchModifiers(e, false),
      onFocus: () => {
        if (leftAt.current !== null) {
          discountAwayTime(Date.now() - leftAt.current);

          leftAt.current = null;
        }

        setFocus('in');
      },
      onBlur: (e: ReactFocusEvent<HTMLDivElement>) => {
        const chrome = !!e.relatedTarget?.closest(CHROME);

        // the settings beside the line are a place a keystroke still types, so the clocks keep
        // running for them. everywhere else the box has stopped listening. a window switch blurs
        // the element too, so this covers leaving the tab as much as clicking away
        if (!chrome) {
          leftAt.current = Date.now();
        }

        // a Shift released out there sends its keyup out there too. Caps Lock stays as it was
        // said, since it is still on until a key event says otherwise
        shifts.current.clear();
        setNotice(current => (current?.kind === 'shift' ? null : current));

        setFocus(chrome ? 'chrome' : 'out');
      },
    }),
  };

  // the two ways back into typing that the surface's own handler cannot hear, because the
  // focus is somewhere else.
  //
  // Enter is the veil's own offer, so that the keyboard alone gets back to typing. it never reaches
  // the lesson, since the surface has no focus at the moment it fires.
  //
  // a character is the other, and it is what makes the settings beside the line typable: pressing a
  // letter in that panel means the visitor is typing again. the focus comes back with the
  // keystroke, so only the first one is caught here, and everything after it lands on the surface
  // as usual, spaces included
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

      // the target is asked as well as the state: a page opened in a tab behind is sent no focus
      // events, so the line never heard that the focus was its own before the chrome took it
      const chrome = focus === 'chrome'
        || (e.target instanceof Element && !!e.target.closest(CHROME));

      if (!chrome || editable(e.target)) {
        return;
      }

      const character = characterOf(e);

      // Enter and Space are how a keyboard reaches the buttons in that panel, and a
      // key cannot belong to both
      if (!character || character === '\n' || character === ' ') {
        return;
      }

      keepFromBrowser(e);

      surface.current?.focus();

      // the Shift rule has nothing to go on here, since the Shift went down in the panel, but Caps
      // Lock is on the keystroke itself
      if (e.getModifierState('CapsLock')) {
        setNotice(CAPS_LOCK);

        return;
      }

      onType?.(character);
    };

    document.addEventListener('keydown', resume);

    return () => document.removeEventListener('keydown', resume);
  }, [typable, active, surface, focus, onType]);

  // a line on its way to being typed — Race's, until the gun — has no focus yet, so an early Space
  // lands on the page and would scroll the line away just as it opens
  const waiting = !!onType && !enabled;

  useEffect(() => {
    if (!waiting) {
      return undefined;
    }

    const hold = (e: KeyboardEvent) => {
      if (e.key === ' ' && !elsewhere(e.target)) {
        e.preventDefault();
      }
    };

    document.addEventListener('keydown', hold);

    return () => document.removeEventListener('keydown', hold);
  }, [waiting]);

  // being typable takes the focus, whether that is the countdown ending in Race or a lesson simply
  // being on screen: opening one is the whole of asking to type.
  //
  // without `preventScroll` the browser drags the surface to the top of the
  // window as the page settles
  const wasTypable = useRef(false);

  useEffect(() => {
    if (typable && !wasTypable.current) {
      surface.current?.focus({ preventScroll: true });
    }

    wasTypable.current = typable;
  }, [typable, surface]);

  // or the finished session's hits and typos would follow the visitor into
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
    // only a surface that has been *left* is veiled. one that has never held the focus is about to
    // be handed it by the effect above, and "click to activate" over it would be in the server
    // markup of every page load
    veiled: typable && focus === 'out',
    // why the last keystroke was turned away, until one is not
    notice,
  };
};

export default useTypingLoop;
