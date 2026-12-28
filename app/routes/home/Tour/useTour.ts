import { useEffect, useState, useSyncExternalStore } from 'react';

import { isKeyboardless } from 'components/KeyboardNeeded/keyboardless';
import { useSelector } from 'store/react';
import { isNewcomer } from 'store/slices/modes/learn';

import { markSeen, seenParts, subscribe } from './seen';

export type Stop = 'line' | 'board' | 'figures' | 'letters' | 'gear';

// two parts, because they are about two moments. where the fingers go has to be said before the
// first keystroke, and nothing else on the page can be: the figures are dashes and the caps are
// empty until a lesson has been typed. so the rest waits for the first one to end
const PARTS: Stop[][] = [
  ['line', 'board'],
  ['figures', 'letters', 'gear'],
];

// a phone is shown a notice in place of the page, so there is nothing on it to explain
const partsBehind = () => (isKeyboardless() ? PARTS.length : seenParts());

// which hint is up, and the ways on from it.
//
// the second part needs the first lesson to end on this page: a visitor who arrives with lessons
// behind them has found their way about already
const useTour = () => {
  const newcomer = useSelector(({ learn }) => isNewcomer(learn));
  const [arrivedNew] = useState(newcomer);
  const [index, setIndex] = useState(0);

  // null for the server and the render that hydrates, neither of which can read the browser
  const behind = useSyncExternalStore(subscribe, partsBehind, () => null);

  // somebody who has typed here before is past the hints for good. written down, because what says
  // so goes when they sign out, and the page would then take them for new
  useEffect(() => {
    if (!arrivedNew && seenParts() < PARTS.length) {
      markSeen(PARTS.length);
    }
  }, [arrivedNew]);

  const part = newcomer ? 0 : 1;
  const open = arrivedNew && behind !== null && behind <= part;
  const stops = PARTS[part];

  const leave = (parts: number) => {
    markSeen(parts);
    setIndex(0);
  };

  return {
    stop: open ? stops[index] : null,
    step: index + 1,
    total: stops.length,
    // the last one there is, with nothing after it to skip
    last: part === PARTS.length - 1 && index === stops.length - 1,
    // known to be closed, which before hydration it is not
    closed: behind !== null && !open,
    // the first part gives way to the first character typed. the second does not: it comes up
    // under hands still typing, and would be gone before it was read
    holdsLine: open && part > 0,
    next: () => {
      if (index < stops.length - 1) {
        setIndex(index + 1);
      }
      else {
        leave(part + 1);
      }
    },
    skip: () => leave(PARTS.length),
    typed: () => {
      if (open) {
        leave(part + 1);
      }
    },
  };
};

export default useTour;
