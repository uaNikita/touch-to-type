import _ from 'lodash';

import { defaults, defaultsWhichCanBeOverwrittenByLS } from 'Constants/defaultState';
import { tempCookie, tempLocalStorage, mergeState } from 'Utils';
import { processAction } from './main';
import { fetchJSON } from './fetch';

const CLEAR_STATE = 'user/CLEAR_STATE';
const SET_STATE = 'user/SET_STATE';
const ADD_STATISTIC = 'user/ADD_STATISTIC';
const SET_HIDDEN_CHARS = 'user/SET_HIDDEN_CHARS';

// cloned so that live state and Constants/defaultState never share a nested object
const initialState = _.cloneDeep(defaults.user);

export default (state = initialState, action = {}) => {
  switch (action.type) {
    case CLEAR_STATE:
      return {
        ...state,
        ..._.cloneDeep(defaults.user),
        ..._.cloneDeep(defaultsWhichCanBeOverwrittenByLS.user),
      };

    case SET_STATE:
      return mergeState(state, action.data);

    case ADD_STATISTIC: {
      const { statistic } = state;
      const index = statistic.findIndex(({ start }) => start === action.statistic.start);

      return {
        ...state,

        statistic: index === -1
          ? [...statistic, action.statistic]
          : statistic.map((session, i) => (i === index ? action.statistic : session)),
      };
    }

    case SET_HIDDEN_CHARS:
      return { ...state, hiddenChars: action.value };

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

export const setHiddenChars = value => ({
  type: SET_HIDDEN_CHARS,
  value,
});

export const processSetSettings = (() => {
  const deferredFetch = _.throttle(
    (dispatch, settings) => dispatch(fetchJSON('/user', {
      method: 'PATCH',
      body: settings,
    })),
    1000,
  );

  return settings => dispatch => {
    dispatch(setState(settings));

    return dispatch(processAction(
      () => tempCookie.assign({
        user: settings,
      }),
      () => deferredFetch(dispatch, settings),
    ));
  };
})();

export const addStatistic = statistic => ({
  type: ADD_STATISTIC,
  statistic,
});

export const processAddStatistic = (() => {
  const deferredFetch = _.throttle(
    (dispatch, body) => dispatch(fetchJSON('/user/statistic', { body })),
    2000,
  );

  return () => (dispatch, getState) => {
    const { user, main } = getState();

    const body = {
      keyboard: user.keyboard,
      mode: user.mode,
      end: Date.now(),
      ...main.sessionStatistic,
    };

    dispatch(addStatistic(body));

    return dispatch(processAction(
      () => tempLocalStorage.path('user.statistic', getState().user.statistic),
      () => deferredFetch(dispatch, body),
    ));
  };
})();
