import _ from 'lodash';

import { getIdsFromCharacter } from 'Utils';
import { keyboards } from 'Constants/languages';

const emptySessionStatistic = () => ({
  presses: [],
  start: undefined,
});

// this slice is not in Constants/defaultState and never arrives from outside — the
// server renders from these values and the client picks them up out of PRELOADED_STATE
const initialState = () => ({
  keys: _.find(keyboards, { name: 'english' }).keys,

  pressedKeys: [],

  pressedWrongKeys: [],

  sessionStatistic: emptySessionStatistic(),

  idCharsToType: '',

  globalMessage: false,
});

export default ({ patch, reset, get }) => ({
  main: initialState(),

  clearMainState: () => reset(initialState()),

  setKeys: keys => patch({ keys }),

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

  setIdsCharToType: id => patch({ idCharsToType: id }),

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
    const { keys } = _.find(keyboards, { name: get().user.keyboard });

    get().setKeys(keys);
  },

  // the fork between the two ways state is persisted: mongo for a signed-in visitor,
  // a cookie and localStorage for everyone else. use it for anything that outlives
  // the page, and note it always answers with a promise
  processAction: (saveToClient, saveToServer) => {
    if (get().user.email) {
      return saveToServer();
    }

    saveToClient();

    return Promise.resolve();
  },

  setCharToType: char => get().setIdsCharToType(getIdsFromCharacter(get().main.keys, char)),

  // lights the on-screen keypad and nothing else. advancing a lesson belongs to the
  // mode, so `typeSyllableMode` and `typeTextMode` call this one, and their containers
  // map it onto the `typeChar` prop that ContentArea reaches for
  typeChar: (char, wrong) => {
    const characterIds = getIdsFromCharacter(get().main.keys, char);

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

  setData: data => {
    get().setTextState(data.modes.text);

    const { modes: { syllable } } = data;

    syllable.fingers = { options: syllable.fingers };
    syllable.free = { options: syllable.free };

    get().setSyllableState(syllable);

    const userData = data;
    delete userData.modes;

    get().setUserState(userData);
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
