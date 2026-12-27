import * as _ from 'lodash-es';

import type { Confusion, Press, Session, UserMode } from 'constants/defaultState';
import type { Run } from 'constants/metrics';

// what one finished run comes to, built out of what the session statistic collected: the row it is
// written down as, and the counts its figures are worked out from. plain functions rather than part
// of the action that posts the row: this is arithmetic over values in hand, where deciding whether
// it goes to postgres or nowhere is the store's business.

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

// a run is the typing rather than the page: it starts at the first keystroke and ends at the
// last. Learn and Practice finish on a keystroke anyway, but a race can be called while nobody is
// typing into it, and that pause is one neither discount can reach — `MAX_PRESS_MS` waits for the
// next keystroke and the focus rule for the focus to come back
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

// the same run as counts, spaces and typos included, for `metricsOf` — which is what the server
// answers with for a run it has kept (`getRecentRuns`). null for a run nobody typed
export const runFrom = ({ start, lastAt, presses }: Omit<Collected, 'confusions'>): Run | null => {
  if (start === undefined || lastAt === undefined) {
    return null;
  }

  const mistakes = _.sumBy(presses, ({ typos = 0 }) => typos);

  return {
    typed: mistakes + _.sumBy(presses, ({ hits = 0 }) => hits),
    mistakes,
    ms: lastAt - start,
  };
};
