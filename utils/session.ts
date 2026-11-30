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
  // the run's two ends, and both of them are keystrokes rather than moments in the page's life
  start: number | undefined;
  lastAt: number | undefined;
}

// a run is the typing rather than the page: it starts at the first keystroke and ends at the
// last, so a racer who finished and then watched the field come in for half a minute did not
// spend that half minute typing.
//
// the end used to be stamped here, as the run was filed, and for anybody who finishes *on* a
// keystroke that is the same moment — Learn and Practice always do. Race is the one mode whose
// run can be filed while nobody is typing into it: the thirty seconds the first finisher puts on
// the clock end the race for everyone still going, whether they are typing or stopped dead. That
// put the whole of such a pause inside the row, and it is time neither discount can reach —
// `MAX_PRESS_MS` waits for the next keystroke and the focus rule waits for the focus to come
// back, and this is a pause nobody came back from
// an untimed keystroke is still in `hits + typos`, which is what /statistic divides by, so it is
// given the key's own average over the keystrokes the clock did time — which leaves that
// average exactly where it was. a key with no timed keystroke this run borrows the run's
// average instead. the count is the browser's alone and does not travel
const fillUntimed = (presses: Press[]): Press[] => {
  const timedOf = (press: Press) => (press.hits ?? 0) + (press.typos ?? 0) - (press.untimed ?? 0);

  const timed = presses.reduce((sum, press) => sum + timedOf(press), 0);
  const ms = presses.reduce((sum, press) => sum + (press.totalMs ?? 0), 0);
  const runAverage = timed > 0 ? ms / timed : 0;

  return presses.map(({ untimed, ...press }) => {
    if (!untimed) {
      return press;
    }

    const own = timedOf(press) - untimed;
    const average = own > 0 ? (press.totalMs ?? 0) / own : runAverage;

    return { ...press, totalMs: Math.round((press.totalMs ?? 0) + untimed * average) };
  });
};

export const sessionFrom = (
  { keyboard, mode, textId }: RunDetails,
  {
    start, lastAt, presses, confusions,
  }: Collected,
): Session | null => {
  // the clock is started by the first keystroke and moved by every one after it, so either of
  // them missing is a run nobody typed — a race can end without this racer having touched a key
  if (start === undefined || lastAt === undefined) {
    return null;
  }

  return {
    keyboard,
    mode,
    textId,
    start,
    end: lastAt,
    presses: fillUntimed(presses),
    confusions,
  };
};
