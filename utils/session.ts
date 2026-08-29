import type { Confusion, Press, Session, UserMode } from 'constants/defaultState';

// what one finished run is written down as, built out of what the session statistic collected.
// a plain function rather than part of the action that posts it: assembling the row is
// arithmetic over values in hand, where deciding whether it goes to postgres or nowhere is
// the store's business.

interface RunDetails {
  keyboard: string;
  mode: UserMode;
  textId?: number | null;
}

interface Collected {
  presses: Press[];
  confusions: Confusion[];
  start: number | undefined;
}

// `lastAt` is not among what it is handed, and that is the whole of why: it exists to turn a
// stream of keystrokes into a per-character time and means nothing to anyone reading the
// session back. the end is stamped here, as the run is filed — a racer who finished and then
// watched the field come in for half a minute did not spend that half minute typing
export const sessionFrom = (
  { keyboard, mode, textId }: RunDetails,
  { start, presses, confusions }: Collected,
): Session | null => {
  // the clock is started by the first keystroke, so no keystroke means no run to file —
  // a race can end without this racer having typed anything into it
  if (start === undefined) {
    return null;
  }

  return {
    keyboard,
    mode,
    textId,
    start,
    end: Date.now(),
    presses,
    confusions,
  };
};
