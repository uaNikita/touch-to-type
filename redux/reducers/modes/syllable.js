import _ from 'lodash';
import { differenceInSeconds } from 'date-fns';

import {
  tempCookie,
  generateLesson,
  getFingersSet,
  getDefaultFingersSetSize,
  getDefaultFreeLetters,
  mergeState,
} from 'Utils';

import { defaults } from 'Constants/defaultState';

import { fetchJSON } from '../fetch';

import {
  typeChar,
  addTouch,
  processAction, setCharToType,
} from '../main';

import { processAddStatistic } from '../user';

const SET_STATE = 'syllable/SET_STATE';
const CLEAR_STATE = 'syllable/CLEAR_STATE';
const TYPE_ON_LESSON = 'syllable/TYPE_ON_LESSON';

const SET_SYLLABLE_MODE = 'syllable/SET_SYLLABLE_MODE';
const SET_CURRENT_LESSON = 'syllable/SET_CURRENT_LESSON';

const UPDATE_FINGERS_OPTIONS = 'syllable/UPDATE_FINGERS_OPTIONS';
const SET_FINGERS_EXAMPLE = 'syllable/SET_FINGERS_EXAMPLE';

const UPDATE_FREE_OPTIONS = 'syllable/UPDATE_FREE_OPTIONS';
const SET_FREE_EXAMPLE = 'syllable/SET_FREE_EXAMPLE';

// cloned so that live state and Constants/defaultState never share a nested object
const initialState = _.cloneDeep(defaults.syllable);

// the free keyboard reports one key at a time, so `letters` arrives as an instruction
// rather than a value — the whole set only on `set`
const applyLetters = (letters, [type, value]) => {
  switch (type) {
    case 'set':
      return value;

    case 'add':
      return _.union(letters, [value]);

    case 'remove':
      return _.without(letters, value);

    default:
      return letters;
  }
};

const updateOptions = (state, mode, options) => ({
  ...state,

  [mode]: {
    ...state[mode],
    options: { ...state[mode].options, ...options },
  },
});

const setExample = (state, mode, example) => ({
  ...state,
  [mode]: { ...state[mode], example },
});

export default (state = initialState, action = {}) => {
  switch (action.type) {
    case SET_STATE:
      return mergeState(state, action.data);

    case CLEAR_STATE:
      return { ...state, ..._.cloneDeep(defaults.syllable) };

    case TYPE_ON_LESSON: {
      const { typed, rest } = state.lesson;

      return {
        ...state,
        lesson: { typed: typed + rest[0], rest: rest.substring(1) },
      };
    }

    case SET_SYLLABLE_MODE:
      return { ...state, mode: action.mode };

    case SET_CURRENT_LESSON:
      return { ...state, lesson: { typed: '', rest: action.lesson } };

    case UPDATE_FINGERS_OPTIONS:
      return updateOptions(state, 'fingers', action.options);

    case SET_FINGERS_EXAMPLE:
      return setExample(state, 'fingers', action.example);

    case UPDATE_FREE_OPTIONS: {
      const { options } = action;

      return updateOptions(state, 'free', options.letters
        ? { ...options, letters: applyLetters(state.free.options.letters, options.letters) }
        : options);
    }

    case SET_FREE_EXAMPLE:
      return setExample(state, 'free', action.example);

    default:
      return state;
  }
};

export const clearState = () => ({
  type: CLEAR_STATE,
});

export const setState = data => ({
  type: SET_STATE,
  data,
});

export const setMode = mode => ({
  type: SET_SYLLABLE_MODE,
  mode,
});

export const setCurrentLesson = lesson => ({
  type: SET_CURRENT_LESSON,
  lesson,
});

export const updateFingersOptions = options => ({
  type: UPDATE_FINGERS_OPTIONS,
  options,
});

export const setFingersExample = example => ({
  type: SET_FINGERS_EXAMPLE,
  example,
});

export const updateFreeOptions = options => ({
  type: UPDATE_FREE_OPTIONS,
  options,
});

export const setFreeExample = example => ({
  type: SET_FREE_EXAMPLE,
  example,
});

export const typeOnLesson = () => ({
  type: TYPE_ON_LESSON,
});

export const processSetSettings = (() => {
  const deferredFetch = _.throttle(
    (dispatch, settings) => dispatch(fetchJSON('/syllable', {
      method: 'PATCH',
      body: settings,
    })),
    1000,
  );

  // the api keeps a mode's options directly under its name while the store nests them
  // one deeper, under `options`. the two shapes are built separately: dispatching the
  // api one into the store put a `letters` and a `maxLettersInWord` alongside `options`
  return ({ free, fingers, ...rest }) => (dispatch, getState) => {
    const body = { ...rest };

    if (free && free.options) {
      dispatch(updateFreeOptions(free.options));

      body.free = getState().syllable.free.options;
    }

    if (fingers && fingers.options) {
      dispatch(updateFingersOptions(fingers.options));

      body.fingers = getState().syllable.fingers.options;
    }

    dispatch(setState(rest));

    return dispatch(processAction(
      () => tempCookie.path('syllable', getState().syllable),
      () => deferredFetch(dispatch, body),
    ));
  };
})();

export const processSetOptions = (() => {
  const deferredFetch = _.throttle(
    (dispatch, mode, options) => dispatch(fetchJSON('/syllable', {
      body: {
        [mode]: options,
      },
    })),
    1000,
  );

  return ({ mode, options }) => (dispatch, getState) => {
    switch (mode) {
      case 'fingers':
        dispatch(updateFingersOptions(options));
        break;
      case 'free':
        dispatch(updateFreeOptions(options));
        break;
      default:
    }

    return dispatch(processAction(
      () => tempCookie.path(
        `syllable.${mode}.options`,
        getState().syllable[mode].options,
      ),
      () => deferredFetch(dispatch, mode, options),
    ));
  };
})();

const generateFingersLesson = () => (
  (dispatch, getState) => {
    const { main, user, syllable } = getState();

    const fingersSet = getFingersSet(main.keys);

    fingersSet.splice(syllable.fingers.options.setSize);

    return generateLesson({
      keyboard: user.keyboard,
      maxLettersInWord: syllable.fingers.options.maxLettersInWord,
      letters: _.flatten(fingersSet),
    });
  }
);

const generateFreeLesson = () => (
  (dispatch, getState) => {
    const { user, syllable } = getState();
    const { maxLettersInWord, letters } = syllable.free.options;

    return generateLesson({
      keyboard: user.keyboard,
      maxLettersInWord,
      letters,
    });
  }
);

export const setCurrentLessonFromCurrentMode = () => (
  (dispatch, getState) => {
    const { syllable } = getState();

    dispatch(setCurrentLesson(syllable[syllable.mode].example));
  }
);

export const generateAndSetLessonForMode = mode => (
  (dispatch, getState) => {
    let lesson;

    switch (mode) {
      case 'fingers':
        lesson = dispatch(generateFingersLesson());
        dispatch(setFingersExample(lesson));
        break;

      case 'free':
        lesson = dispatch(generateFreeLesson());
        dispatch(setFreeExample(lesson));
        break;
      default:
    }

    // if current mode is active then we change lesson for typing also
    if (mode === getState().syllable.mode) {
      dispatch(setCurrentLesson(lesson));
    }
  }
);

export const updateCharToType = () => (
  (dispatch, getState) => {
    const { rest } = getState().syllable.lesson;

    dispatch(setCharToType(rest ? rest[0] : null));
  }
);

export const typeSyllableMode = char => (
  (dispatch, getState) => {
    const state = getState();
    const syllableState = state.syllable;

    const lessonRest = syllableState.lesson.rest;

    const hit = lessonRest[0] === char;

    dispatch(typeChar(char, !hit));

    dispatch(addTouch(hit, char));

    if (hit) {
      dispatch(typeOnLesson());

      // if this is last character of line need to refresh it
      if (lessonRest.length === 1) {
        let lesson = '';

        switch (syllableState.mode) {
          case 'fingers':
            lesson = dispatch(generateFingersLesson());
            dispatch(setFingersExample(lesson));
            break;

          case 'free':
            lesson = dispatch(generateFreeLesson());
            dispatch(setFreeExample(lesson));
            break;

          default:
        }

        dispatch(setCurrentLesson(lesson));
      }

      dispatch(updateCharToType());
    }

    const sessionStart = state.main.sessionStatistic.start;

    if (differenceInSeconds(Date.now(), sessionStart) > 10) {
      dispatch(processAddStatistic());
    }
  }
);

export const initLessons = () => (
  (dispatch, getState) => {
    const { main, syllable } = getState();

    if (!syllable.fingers.options.setSize) {
      dispatch(processSetOptions({
        mode: 'fingers',
        options: {
          setSize: getDefaultFingersSetSize(main.keys),
        },
      }));
    }

    if (!syllable.free.options.letters) {
      dispatch(processSetOptions({
        mode: 'free',
        options: {
          letters: ['set', getDefaultFreeLetters(main.keys)],
        },
      }));
    }

    const fingersExample = dispatch(generateFingersLesson());
    dispatch(setFingersExample(fingersExample));

    const freeExample = dispatch(generateFreeLesson());
    dispatch(setFreeExample(freeExample));

    const examples = {
      fingers: fingersExample,
      free: freeExample,
    };

    dispatch(setCurrentLesson(examples[getState().syllable.mode]));
  }
);
