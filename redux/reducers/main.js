import _ from 'lodash';

import { getIdsFromCharacter } from 'Utils';
import { keyboards } from 'Constants/languages';

import { fetchJSON } from './fetch';
import { setState as setUserState } from './user';
import {
  setState as setTextState,
} from './modes/text';
import {
  setState as setSyllableState,
  initLessons,
} from './modes/syllable';

const CLEAR_STATE = 'main/CLEAR_STATE';
const PRESS_KEYS = 'main/PRESS_KEYS';
const UNPRESS_KEYS = 'main/UNPRESS_KEYS';
const ZEROING_STATISTIC = 'main/ZEROING_STATISTIC';
const SET_KEYS = 'main/SET_KEYS';
const PRESS_WRONG_KEYS = 'main/PRESS_WRONG_KEYS';
const UNPRESS_WRONG_KEYS = 'main/UNPRESS_WRONG_KEYS';
const SET_START_TYPING_TIME = 'main/SET_START_TYPING_TIME';
const SET_IDS_CHAR_TO_TYPE = 'main/SET_IDS_CHAR_TO_TYPE';
const ADD_TOUCH = 'main/ADD_TOUCH';
const SET_GLOBAL_MESSAGE = 'main/SET_GLOBAL_MESSAGE';

const emptySessionStatistic = () => ({
  presses: [],
  start: undefined,
});

// this slice is not in Constants/defaultState and never arrives from outside — the
// server renders from these values and the client picks them up out of PRELOADED_STATE
const initialState = {
  keys: _.find(keyboards, { name: 'english' }).keys,

  pressedKeys: [],

  pressedWrongKeys: [],

  sessionStatistic: emptySessionStatistic(),

  idCharsToType: '',

  globalMessage: false,
};

export default (state = initialState, action = {}) => {
  switch (action.type) {
    case CLEAR_STATE:
      return initialState;

    case SET_KEYS:
      return { ...state, keys: action.keys };

    case PRESS_KEYS:
      return { ...state, pressedKeys: _.union(state.pressedKeys, action.ids) };

    case UNPRESS_KEYS:
      return { ...state, pressedKeys: _.difference(state.pressedKeys, action.ids) };

    case PRESS_WRONG_KEYS:
      return { ...state, pressedWrongKeys: _.union(state.pressedWrongKeys, action.ids) };

    case UNPRESS_WRONG_KEYS:
      return { ...state, pressedWrongKeys: _.difference(state.pressedWrongKeys, action.ids) };

    case SET_START_TYPING_TIME:
      return {
        ...state,
        sessionStatistic: { ...state.sessionStatistic, start: action.time },
      };

    case SET_IDS_CHAR_TO_TYPE:
      return { ...state, idCharsToType: action.id };

    case ADD_TOUCH: {
      const type = action.hit ? 'hits' : 'typos';
      const { presses } = state.sessionStatistic;
      const index = presses.findIndex(press => press.character === action.character);

      return {
        ...state,
        sessionStatistic: {
          ...state.sessionStatistic,

          presses: index === -1
            ? [...presses, { character: action.character, [type]: 1 }]
            : presses.map((press, i) => (
              i === index
                ? { ...press, [type]: (press[type] || 0) + 1 }
                : press
            )),
        },
      };
    }

    case ZEROING_STATISTIC:
      return { ...state, sessionStatistic: emptySessionStatistic() };

    case SET_GLOBAL_MESSAGE:
      return { ...state, globalMessage: action.message };

    default:
      return state;
  }
};

export const clearState = () => ({
  type: CLEAR_STATE,
});

export const setKeys = keys => ({
  type: SET_KEYS,
  keys,
});

export const pressKeys = ids => ({
  type: PRESS_KEYS,
  ids,
});

export const unPressKeys = ids => ({
  type: UNPRESS_KEYS,
  ids,
});

export const pressWrongKeys = ids => ({
  type: PRESS_WRONG_KEYS,
  ids,
});

export const unPressWrongKeys = ids => ({
  type: UNPRESS_WRONG_KEYS,
  ids,
});

export const setStartTypingTime = time => ({
  type: SET_START_TYPING_TIME,
  time,
});

export const setIdsCharToType = id => ({
  type: SET_IDS_CHAR_TO_TYPE,
  id,
});

export const addTouch = (hit, character) => ({
  type: ADD_TOUCH,
  hit,
  character,
});

export const zeroingStatic = () => ({
  type: ZEROING_STATISTIC,
});

export const setGlobalMessage = message => ({
  type: SET_GLOBAL_MESSAGE,
  message,
});

export const getKeysFromKeyboard = () => (
  (dispatch, getState) => {
    const { keys } = _.find(keyboards, { name: getState().user.keyboard });

    dispatch(setKeys(keys));
  }
);

export const processAction = (saveToClient, saveToServer) => (
  (dispatch, getState) => {
    let promise = Promise.resolve();

    if (getState().user.email) {
      promise = saveToServer();
    }
    else {
      saveToClient();
    }

    return promise;
  }
);

export const setCharToType = char => (
  (dispatch, getState) => {
    dispatch(setIdsCharToType(getIdsFromCharacter(getState().main.keys, char)));
  }
);

// lights the on-screen keypad and nothing else. advancing a lesson belongs to the mode,
// so `typeSyllableMode` and `typeTextMode` call this one, and their containers map it
// onto the `typeChar` prop that ContentArea reaches for
export const typeChar = (char, wrong) => (
  (dispatch, getState) => {
    const characterIds = getIdsFromCharacter(getState().main.keys, char);

    dispatch(pressKeys(characterIds));

    if (wrong) {
      dispatch(pressWrongKeys(characterIds));
    }

    // unpress keys
    setTimeout(() => {
      dispatch(unPressKeys(characterIds));

      if (wrong) {
        dispatch(unPressWrongKeys(characterIds));
      }
    }, 100);
  }
);

export const init = () => (
  dispatch => {
    dispatch(getKeysFromKeyboard());

    dispatch(initLessons());
  }
);

export const setData = data => (
  dispatch => {
    dispatch(setTextState(data.modes.text));

    const { modes: { syllable } } = data;

    syllable.fingers = { options: syllable.fingers };
    syllable.free = { options: syllable.free };

    dispatch(setSyllableState(syllable));

    const userData = data;
    delete userData.modes;

    dispatch(setUserState(userData));
  }
);

// just for server
export const getData = options => (
  dispatch => (
    dispatch(fetchJSON('/user', { method: 'GET' }, options))
      .then(res => {
        if (res.ok) {
          dispatch(setData(res.data));
        }

        return res;
      })
  )
);
