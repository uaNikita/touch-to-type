import _ from 'lodash';

import { getIdsFromCharacter } from 'utils';
import { keyboards } from 'constants/languages';
import type { Key } from 'constants/languages/types';

import type { MainActions, MainState, SessionStatistic, Slice, SliceApi } from '../types';

const emptySessionStatistic = (): SessionStatistic => ({
  presses: [],
  start: undefined,
});

// this slice is not in constants/defaultState and never arrives from outside — the
// server renders from these values and the client picks them up out of PRELOADED_STATE
const initialState = (): MainState => ({
  keys: _.find(keyboards, { name: 'english' })!.keys,

  pressedKeys: [],

  pressedWrongKeys: [],

  sessionStatistic: emptySessionStatistic(),

  idCharsToType: [],

  globalMessage: false,
});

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

  setIdsCharToType: ids => patch({ idCharsToType: ids }),

  addTouch: (hit, character) => patch(main => {
    const type = hit ? 'hits' : 'typos';
    const { presses } = main.sessionStatistic;
    const index = presses.findIndex(press => press.character === character);

    return {
      sessionStatistic: {
        ...main.sessionStatistic,

        presses: index === -1
          ? [...presses, { character, [type]: 1 }]
          : presses.map((press, i) => (
            i === index
              ? { ...press, [type]: (press[type] || 0) + 1 }
              : press
          )),
      },
    };
  }),

  zeroingStatic: () => patch({ sessionStatistic: emptySessionStatistic() }),

  setGlobalMessage: message => patch({ globalMessage: message }),

  getKeysFromKeyboard: () => {
    const { keys } = _.find(keyboards, { name: get().user.keyboard })!;

    get().setKeys(keys);
  },

  // the fork between the two ways state is persisted: mongo for a signed-in visitor,
  // a cookie and localStorage for everyone else. use it for anything that outlives
  // the page, and note it always answers with a promise — the saves are throttled, and
  // a throttled call answers undefined until the first one has run
  processAction: (saveToClient, saveToServer) => {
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
  // mode, so `typeSyllableMode` and `typeTextMode` call this one and are themselves what
  // their mode hands to `useTypingLoop`
  typeChar: (character, wrong) => {
    const characterIds = getIdsFromCharacter(get().main.keys, character);

    get().pressKeys(characterIds);

    if (wrong) {
      get().pressWrongKeys(characterIds);
    }

    // unpress keys
    setTimeout(() => {
      get().unPressKeys(characterIds);

      if (wrong) {
        get().unPressWrongKeys(characterIds);
      }
    }, 100);
  },

  init: () => {
    get().getKeysFromKeyboard();

    get().initLessons();
  },

  // the api nests a mode's settings one level shallower than the store does, so the two
  // shapes are bridged here. it used to do it by mutating the response in place
  setData: ({ modes, ...user }) => {
    get().setTextState(modes.text);

    get().setSyllableState({
      ...modes.syllable,
      fingers: { options: modes.syllable.fingers },
      free: { options: modes.syllable.free },
    });

    get().setUserState(user);
  },

  // just for server
  getData: options => get().fetchJSON('/user', { method: 'GET' }, options)
    .then(res => {
      if (res.ok) {
        get().setData(res.data);
      }

      return res;
    }),
});
