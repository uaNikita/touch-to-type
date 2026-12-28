import * as _ from 'lodash-es';

import { getIdsFromCharacter, playKeySound } from 'utils';
import { keyboards } from 'constants/languages';
import { defaults } from 'constants/defaultState';

import { sliceWriter } from '../actions';
import type { AppStore, MainState, SessionStatistic } from '../types';

// the longest gap that still counts as reaching for a key. past it the visitor has stopped typing,
// and the pause is charged to no character, or it would top *Slowest to reach* for good.
//
// the other half of the focus rule in `useTypingLoop`: walking away without touching the window
// blurs nothing, so the gap between two keystrokes is the only evidence
export const MAX_PRESS_MS = 5_000;

const emptySessionStatistic = (): SessionStatistic => ({
  presses: [],
  confusions: [],
  start: undefined,
  lastAt: undefined,
});

export const initialState = (): MainState => ({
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
  // the surface was not listening for `ms`, so nothing measuring typing may charge it
  discountAwayTime: (ms: number) => void;
  // a typo is charged to `expected`, the character the visitor could not type. `actual` is only the
  // other half of a confusion pair
  addTouch: (expected: string, actual: string) => void;
  clearSessionStatistic: () => void;
  setGlobalMessage: (text: string | false, join?: string) => void;
  setVeiled: (veiled: boolean) => void;
  getKeysFromKeyboard: () => void;
  // saves what outlives the page: to postgres for a signed-in visitor, to the browser for everyone
  // else. always answers a promise, where a throttled save answers undefined until its first run
  processAction: (
    saveToClient: () => void,
    saveToServer: () => Promise<unknown> | undefined,
  ) => Promise<unknown>;
  setCharToType: (character: string | null | undefined) => void;
  typeChar: (character: string, wrong?: boolean) => void;
}

// the bottom of the graph: every other domain calls this one, and it calls none
export const createMainActions = (store: AppStore): MainActions => {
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

  // the clocks are moved rather than stopped: there is no paused state to get stuck in, and every
  // reader goes on subtracting two timestamps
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

    addTouch: (expected, actual) => {
      const now = Date.now();
      const { lastAt } = getState().main.sessionStatistic;

      const gap = lastAt === undefined ? 0 : now - lastAt;

      // what is past the ceiling was nobody typing, so it comes off the clocks as unfocused time
      // does. `lastAt` moves too, and the patch below overwrites it with `now`
      discountAwayTime(gap - MAX_PRESS_MS);

      // the first keystroke of a run has nothing to be timed against, and one after a pause timed
      // the pause. both are counted and charged nothing: `sessionFrom` fills their time in from the
      // key's other keystrokes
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

    // falls back rather than throws: this runs during the render, so a stored layout nobody ships
    // would take down every page of that account
    getKeysFromKeyboard: () => {
      const name = getState().user.keyboard;

      const keyboard = _.find(keyboards, { name })
        ?? _.find(keyboards, { name: defaults.user.keyboard });

      patch({ keys: keyboard?.keys ?? [] });
    },

    processAction: (saveToClient, saveToServer) => {
      // a render must not write, and init() comes through here during one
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

    // answers with the keypad, the caret and the sound. moving the text on is the mode's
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

      // lit just long enough to follow at speed
      setTimeout(() => {
        unPressKeys(characterIds);

        if (wrong) {
          unPressWrongKeys(characterIds);
        }
      }, 100);
    },
  });
};
