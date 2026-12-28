import * as _ from 'lodash-es';
import type { StoreApi } from 'zustand/vanilla';

import { getIdsFromCharacter, playKeySound } from 'utils';
import { keyboards } from 'constants/languages';
import { defaults } from 'constants/defaultState';

import { sliceWriter } from '../actions';
import type { MainState, SessionStatistic, Slice, Store } from '../types';

// the longest gap that still counts as reaching for a key. past this nobody is reaching — they
// have stopped typing — and the whole of the pause would otherwise land on the one character
// they stopped at, be summed with every past session and sit at the top of *Slowest to reach*
// on /statistic for good. even five seconds of it would, which is why such a keystroke is
// charged nothing rather than the ceiling.
//
// this is the other half of the focus rule in `useTypingLoop`, and the half that needs no
// evidence from the browser: a visitor who walks away without touching the window blurs
// nothing, so the gap between two keystrokes is all there is to go on
export const MAX_PRESS_MS = 5_000;

const emptySessionStatistic = (): SessionStatistic => ({
  presses: [],
  confusions: [],
  start: undefined,
  lastAt: undefined,
});

// this slice is not in constants/defaultState and never arrives from outside — the server
// renders from these values and they reach the browser as the root route's loader data
const initialState = (): MainState => ({
  keys: _.find(keyboards, { name: 'english' })!.keys,

  pressedKeys: [],

  pressedWrongKeys: [],

  sessionStatistic: emptySessionStatistic(),

  charToType: null,

  idCharsToType: [],

  missed: false,

  globalMessage: false,

  veiled: false,
});

export interface MainActions {
  clearState: () => void;
  pressKeys: (ids: string[]) => void;
  unPressKeys: (ids: string[]) => void;
  pressWrongKeys: (ids: string[]) => void;
  unPressWrongKeys: (ids: string[]) => void;
  // the surface was not listening for `ms`, so nothing measuring typing may charge it. the
  // clocks are pushed forward rather than a pause being held anywhere, which is what keeps
  // `lastAt - start` and `now - lastAt` the subtractions they are
  discountAwayTime: (ms: number) => void;
  // both characters, because a miss is a fact about two of them: `expected` is what the
  // lesson asked for and is what the typo is charged to, `actual` is what arrived and is
  // only half of a confusion pair. passing one character and a boolean is what let a typo
  // land on the key that was pressed, leaving the key that was missed looking clean.
  addTouch: (expected: string, actual: string) => void;
  clearSessionStatistic: () => void;
  setGlobalMessage: (text: string | false, join?: string) => void;
  setVeiled: (veiled: boolean) => void;
  getKeysFromKeyboard: () => void;
  // the fork between the two ways state is persisted, and it always answers a promise
  processAction: (
    saveToClient: () => void,
    saveToServer: () => Promise<unknown> | undefined,
  ) => Promise<unknown>;
  setCharToType: (character: string | null | undefined) => void;
  typeChar: (character: string, wrong?: boolean) => void;
}

export default (): Slice<'main'> => ({ main: initialState() });

// built over the store rather than kept in it, as every domain's are. it is the bottom of the
// graph: it reads the visitor's settings and calls nobody, and everything else calls it
export const createMainActions = (store: StoreApi<Store>): MainActions => {
  const { getState } = store;

  const { patch, reset } = sliceWriter(store, 'main');

  const pressKeys: MainActions['pressKeys'] = ids => patch(main => ({
    pressedKeys: _.union(main.pressedKeys, ids),
  }));

  const unPressKeys: MainActions['unPressKeys'] = ids => patch(main => ({
    pressedKeys: _.difference(main.pressedKeys, ids),
  }));

  const pressWrongKeys: MainActions['pressWrongKeys'] = ids => patch(main => ({
    pressedWrongKeys: _.union(main.pressedWrongKeys, ids),
  }));

  const unPressWrongKeys: MainActions['unPressWrongKeys'] = ids => patch(main => ({
    pressedWrongKeys: _.difference(main.pressedWrongKeys, ids),
  }));

  // a keystroke is only typing while the surface has focus, so the time it did not have any
  // is not time anybody spent typing. the clocks are moved rather than stopped: there is no
  // paused state to get stuck in, and every reader of them goes on subtracting two timestamps.
  //
  // the line's own settings panel is deliberately not part of this — a character pressed there
  // types, so its clock has no business stopping. see `useTypingLoop`, which decides that
  const discountAwayTime: MainActions['discountAwayTime'] = ms => {
    if (ms <= 0) {
      return;
    }

    patch(main => {
      const { start, lastAt } = main.sessionStatistic;

      return {
        sessionStatistic: {
          ...main.sessionStatistic,
          start: start === undefined ? undefined : start + ms,
          lastAt: lastAt === undefined ? undefined : lastAt + ms,
        },
      };
    });
  };

  return ({
    clearState: () => reset(initialState()),

    pressKeys,

    unPressKeys,

    pressWrongKeys,

    unPressWrongKeys,

    discountAwayTime,

    // the touch is charged to `expected`, the character the lesson asked for, because that is
    // the one the visitor cannot type. it used to be charged to the character that arrived,
    // which left the missed key looking clean and blamed whichever neighbour was hit instead.
    //
    // one keystroke records three things: the tally on the expected character, how long it took,
    // and — on a miss — what turned up in its place. the first of a run starts its clock as well
    addTouch: (expected, actual) => {
      const now = Date.now();
      const { lastAt } = getState().main.sessionStatistic;

      const gap = lastAt === undefined ? 0 : now - lastAt;

      // whatever of that gap is past the ceiling was nobody typing, so it comes off the clocks
      // exactly as time the surface spent unfocused does — this is the half of that rule the
      // browser has no event for.
      //
      // it shifts `lastAt` along with `start`, which the patch below then overwrites with `now`,
      // and that is what we want: the next gap starts here
      discountAwayTime(gap - MAX_PRESS_MS);

      // a keystroke the clock cannot speak for: the first of a run, with nothing to be timed
      // against, and one after a pause, which timed the pause rather than the reach. it is counted
      // and charged nothing, and `sessionFrom` fills its time in from the key's other keystrokes —
      // so it neither flatters a key with a zero nor sinks it with five seconds
      const untimed = lastAt === undefined || gap > MAX_PRESS_MS;
      const elapsed = untimed ? 0 : gap;

      patch(main => {
        const { start, presses, confusions } = main.sessionStatistic;

        const hit = expected === actual;
        const type = hit ? 'hits' : 'typos';

        const index = presses.findIndex(press => press.character === expected);

        const nextPresses = index === -1
          ? [...presses, {
            character: expected, [type]: 1, totalMs: elapsed, ...(untimed && { untimed: 1 }),
          }]
          : presses.map((press, i) => (i === index
            ? {
              ...press,
              [type]: (press[type] ?? 0) + 1,
              totalMs: (press.totalMs ?? 0) + elapsed,
              ...(untimed && { untimed: (press.untimed ?? 0) + 1 }),
            }
            : press));

        let nextConfusions = confusions;

        if (!hit) {
          const pairIndex = confusions.findIndex(
            pair => pair.expected === expected && pair.actual === actual,
          );

          nextConfusions = pairIndex === -1
            ? [...confusions, { expected, actual, count: 1 }]
            : confusions.map((pair, i) => (
              i === pairIndex ? { ...pair, count: pair.count + 1 } : pair
            ));
        }

        return {
          sessionStatistic: {
            start: start ?? now,

            lastAt: now,

            presses: nextPresses,

            confusions: nextConfusions,
          },
        };
      });
    },

    clearSessionStatistic: () => patch({ sessionStatistic: emptySessionStatistic() }),

    setGlobalMessage: (text, join) => patch({ globalMessage: text !== false && { text, join } }),

    setVeiled: veiled => patch({ veiled }),

    // the fallback is not defensive dressing: this runs inside init(), which runs during the
    // render, so a stored name no layout answers for would take every page down rather than
    // draw the wrong board. the guards that keep one out are in the controller and on the
    // column; this is what stops one already stored from being unrecoverable
    getKeysFromKeyboard: () => {
      const name = getState().user.keyboard;

      const keyboard = _.find(keyboards, { name })
        ?? _.find(keyboards, { name: defaults.user.keyboard });

      patch({ keys: keyboard?.keys ?? [] });
    },

    // the fork between the two ways state is persisted: postgres for a signed-in visitor, the
    // `tt_anonymous_state` cookie for everyone else. use it for anything that outlives the page,
    // and note it always answers with a promise — the saves are throttled, and a throttled call
    // answers undefined until the first one has run
    processAction: (saveToClient, saveToServer) => {
      // a render must not write. init() runs during ssr and generates a lesson, which comes
      // through here — and for a signed-in visitor `user.email` is set by then, so this used
      // to try to persist it. it only ever appeared to work because fetch.ts rewrote the
      // relative url to the server's own origin and the unauthenticated request 401'd
      if (import.meta.env.SSR) {
        return Promise.resolve();
      }

      if (getState().user.email) {
        return saveToServer() ?? Promise.resolve();
      }

      saveToClient();

      return Promise.resolve();
    },

    setCharToType: character => patch({
      charToType: character ?? null,
      idCharsToType: getIdsFromCharacter(getState().main.keys, character),
      // a run given up on a miss leaves nothing behind for the next one to open on
      missed: false,
    }),

    // answers a keystroke — the keypad, the caret and the sound — and nothing else. advancing a
    // lesson belongs to the mode, so each mode's own `typeCharacter` calls this one and is itself
    // what that mode hands to `useTypingLoop`
    typeChar: (character, wrong) => {
      const characterIds = getIdsFromCharacter(getState().main.keys, character);

      const { sound, missSound, volume } = getState().user.keypad;

      if (wrong ? missSound : sound) {
        playKeySound(wrong ? 'miss' : 'hit', volume);
      }

      patch({ missed: !!wrong });

      pressKeys(characterIds);

      if (wrong) {
        pressWrongKeys(characterIds);
      }

      // the key stays lit for 100 ms, which is long enough to follow at speed
      setTimeout(() => {
        unPressKeys(characterIds);

        if (wrong) {
          unPressWrongKeys(characterIds);
        }
      }, 100);
    },
  });
};
