import _ from 'lodash';

import { getIdsFromCharacter, playKeySound } from 'utils';
import { keyboards } from 'constants/languages';
import type { Key } from 'constants/languages/types';

import type { FetchResponse } from 'utils/api';

import type { MainState, SessionStatistic, Slice, SliceApi, UserResponse } from '../types';

// the longest a single keystroke may be charged with. past this nobody is reaching for a key
// — they have stopped typing — and the whole of the pause would otherwise land on the one
// character they stopped at, be summed with every past session and sit at the top of *Slowest
// to reach* on /statistic for good.
//
// this is the other half of the focus rule in `useTypingLoop`, and the half that needs no
// evidence from the browser: a visitor who walks away without touching the window blurs
// nothing, so the gap between two keystrokes is all there is to go on
const MAX_PRESS_MS = 5_000;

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

  idCharsToType: [],

  globalMessage: false,
});

export interface MainActions {
  clearMainState: () => void;
  setKeys: (keys: Key[]) => void;
  pressKeys: (ids: string[]) => void;
  unPressKeys: (ids: string[]) => void;
  pressWrongKeys: (ids: string[]) => void;
  unPressWrongKeys: (ids: string[]) => void;
  setStartTypingTime: (time: number) => void;
  // the surface was not listening for `ms`, so nothing measuring typing may charge it. the
  // clocks are pushed forward rather than a pause being held anywhere, which is what keeps
  // `end - start`, `now - startedAt` and `now - lastAt` the subtractions they are.
  //
  // this moves the session's clock and no mode's. a run belongs to whichever mode is running
  // it, so that mode is what moves it — `discountLearnAway` and `discountPracticeAway` are
  // what `useTypingLoop` is handed, and each of them calls this one on its way
  discountAwayTime: (ms: number) => void;
  setIdsCharToType: (ids: string[]) => void;
  // both characters, because a miss is a fact about two of them: `expected` is what the
  // lesson asked for and is what the typo is charged to, `actual` is what arrived and is
  // only half of a confusion pair. passing one character and a boolean is what let a typo
  // land on the key that was pressed, leaving the key that was missed looking clean.
  //
  // it answers with how much of the gap before this keystroke was taken off the clocks, which
  // is 0 for an ordinary one. only this can see a pause nobody blurred through, and only the
  // mode can move its own run, so the number has to travel between them
  addTouch: (expected: string, actual: string) => number;
  zeroingStatic: () => void;
  setGlobalMessage: (message: string | false) => void;
  getKeysFromKeyboard: () => void;
  // the fork between the two ways state is persisted, and it always answers a promise
  processAction: (
    saveToClient: () => void,
    saveToServer: () => Promise<unknown> | undefined,
  ) => Promise<unknown>;
  setCharToType: (character: string | null | undefined) => void;
  typeChar: (character: string, wrong?: boolean) => void;
  setData: (data: UserResponse) => void;
  // the browser's own hydration after signing in. the server builds the same payload without
  // a request, so this no longer needs to be handed the express response to write cookies on
  getData: () => Promise<FetchResponse>;
}

export default ({ patch, reset, get }: SliceApi<'main'>): Slice<'main', MainActions> => ({
  main: initialState(),

  clearMainState: () => reset(initialState()),

  setKeys: (keys: Key[]) => patch({ keys }),

  pressKeys: ids => patch(main => ({ pressedKeys: _.union(main.pressedKeys, ids) })),

  unPressKeys: ids => patch(main => ({ pressedKeys: _.difference(main.pressedKeys, ids) })),

  pressWrongKeys: ids => patch(main => ({
    pressedWrongKeys: _.union(main.pressedWrongKeys, ids),
  })),

  unPressWrongKeys: ids => patch(main => ({
    pressedWrongKeys: _.difference(main.pressedWrongKeys, ids),
  })),

  setStartTypingTime: time => patch(main => ({
    sessionStatistic: { ...main.sessionStatistic, start: time },
  })),

  // a keystroke is only typing while the surface has focus, so the time it did not have any
  // is not time anybody spent typing. the clocks are moved rather than stopped: there is no
  // paused state to get stuck in, and every reader of them goes on subtracting two timestamps.
  //
  // the line's own settings panel is deliberately not part of this — a character pressed there
  // types, so its clock has no business stopping. see `useTypingLoop`, which decides that
  discountAwayTime: ms => {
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
  },

  setIdsCharToType: ids => patch({ idCharsToType: ids }),

  // the touch is charged to `expected`, the character the lesson asked for, because that is
  // the one the visitor cannot type. it used to be charged to the character that arrived,
  // which left the missed key looking clean and blamed whichever neighbour was hit instead.
  //
  // one keystroke records three things: the tally on the expected character, how long it took,
  // and — on a miss — what turned up in its place
  addTouch: (expected, actual) => {
    const now = Date.now();
    const { lastAt } = get().main.sessionStatistic;

    // the first keystroke of a run has nothing to be timed against, so it carries no time
    // rather than the whole gap since the page opened
    const gap = lastAt === undefined ? 0 : now - lastAt;

    // whatever of that gap is past the ceiling was nobody typing, so it comes off the clocks
    // exactly as time the surface spent unfocused does — this is the half of that rule the
    // browser has no event for. the session's clock is moved here; the mode's run is moved by
    // the mode, out of what this answers with.
    //
    // it shifts `lastAt` along with the rest, which the patch below then overwrites with
    // `now`, and that is what we want: the next gap starts here
    const discounted = Math.max(0, gap - MAX_PRESS_MS);

    get().discountAwayTime(discounted);

    patch(main => {
      const { presses, confusions } = main.sessionStatistic;

      const hit = expected === actual;
      const type = hit ? 'hits' : 'typos';
      const elapsed = Math.min(gap, MAX_PRESS_MS);

      const index = presses.findIndex(press => press.character === expected);

      const nextPresses = index === -1
        ? [...presses, { character: expected, [type]: 1, totalMs: elapsed }]
        : presses.map((press, i) => (i === index
          ? {
            ...press,
            [type]: (press[type] ?? 0) + 1,
            totalMs: (press.totalMs ?? 0) + elapsed,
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
          ...main.sessionStatistic,

          lastAt: now,

          presses: nextPresses,

          confusions: nextConfusions,
        },
      };
    });

    return discounted;
  },

  zeroingStatic: () => patch({ sessionStatistic: emptySessionStatistic() }),

  setGlobalMessage: message => patch({ globalMessage: message }),

  getKeysFromKeyboard: () => {
    const { keys } = _.find(keyboards, { name: get().user.keyboard })!;

    get().setKeys(keys);
  },

  // the fork between the two ways state is persisted: postgres for a signed-in visitor,
  // a cookie and localStorage for everyone else. use it for anything that outlives
  // the page, and note it always answers with a promise — the saves are throttled, and
  // a throttled call answers undefined until the first one has run
  processAction: (saveToClient, saveToServer) => {
    // a render must not write. init() runs during ssr and generates a lesson, which comes
    // through here — and for a signed-in visitor `user.email` is set by then, so this used
    // to try to persist it. it only ever appeared to work because fetch.ts rewrote the
    // relative url to the server's own origin and the unauthenticated request 401'd
    if (import.meta.env.SSR) {
      return Promise.resolve();
    }

    if (get().user.email) {
      return saveToServer() ?? Promise.resolve();
    }

    saveToClient();

    return Promise.resolve();
  },

  setCharToType: character => (
    get().setIdsCharToType(getIdsFromCharacter(get().main.keys, character))
  ),

  // lights the on-screen keypad and nothing else. advancing a lesson belongs to the
  // mode, so `typeLearnMode` and `typePracticeMode` call this one and are themselves what
  // their mode hands to `useTypingLoop`
  typeChar: (character, wrong) => {
    const characterIds = getIdsFromCharacter(get().main.keys, character);

    // only a correct keystroke clicks. a sound on a typo would be a second thing to notice at
    // the moment the visitor already has one — the key going red
    if (!wrong && get().user.keypad.sound) {
      playKeySound();
    }

    get().pressKeys(characterIds);

    if (wrong) {
      get().pressWrongKeys(characterIds);
    }

    // the key stays lit for 100 ms, which is long enough to follow at speed
    setTimeout(() => {
      get().unPressKeys(characterIds);

      if (wrong) {
        get().unPressWrongKeys(characterIds);
      }
    }, 100);
  },

  // /api/user answers in slice shape, so each branch goes straight to its own setter. the
  // old /user returned a mongoose document with the modes nested a level shallower than the
  // store keeps them, and this bridged the two by mutating the response in place
  setData: ({ user, learn }) => {
    get().setUserState(user);

    get().setLearnProgress(learn);
  },

  // the browser's own hydration, on a reload after signing in. the server does not come
  // through here any more: server/index.mts reads the session and the rows directly rather
  // than making an http request to itself
  getData: () => get().fetchJSON('/api/user', { method: 'GET' })
    .then(res => {
      if (res.ok) {
        get().setData(res.data);
      }

      return res;
    }),
});
