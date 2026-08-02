import _ from 'lodash';
import { differenceInSeconds } from 'date-fns';

import {
  tempCookie,
  tempLocalStorage,
  normalizeString,
  mergeState,
} from 'Utils';

import { defaults, defaultsWhichCanBeOverwrittenByLS } from 'Constants/defaultState';
import { fetchJSON } from '../fetch';
import {
  processAction,
  setCharToType,
  typeChar,
  addTouch,
} from '../main';

import { processAddStatistic } from '../user';

const SET_STATE = 'text/SET_STATE';
const CLEAR_STATE = 'text/CLEAR_STATE';
const SELECT_TEXT = 'text/SELECT_TEXT';
const REFRESH_TEXT = 'text/REFRESH_TEXT';
const ADD_TEXT = 'text/ADD_TEXT';
const REMOVE_TEXT = 'text/REMOVE_TEXT';
const UPDATE_TEXT = 'text/UPDATE_TEXT';
const TYPE_ENTITIE = 'text/TYPE_ENTITIE';

// cloned so that live state and Constants/defaultState never share a nested object
const initialState = _.cloneDeep(defaults.text);

// every entity update rewrites one element and leaves the rest alone
const patchEntity = (state, id, patch) => ({
  ...state,

  entities: state.entities.map(text => (
    text.id === id ? { ...text, ...patch(text) } : text
  )),
});

export default (state = initialState, action = {}) => {
  switch (action.type) {
    case SET_STATE:
      return mergeState(state, action.data);

    case CLEAR_STATE:
      return {
        ...state,
        ..._.cloneDeep(defaults.text),
        ..._.cloneDeep(defaultsWhichCanBeOverwrittenByLS.text),
      };

    case ADD_TEXT:
      return {
        ...state,

        entities: [...state.entities, {
          id: _.last(state.entities).id + 1,
          typed: '',
          last: action.text,
        }],
      };

    case UPDATE_TEXT:
      return patchEntity(state, action.id, () => ({
        typed: '',
        last: action.text,
      }));

    case REMOVE_TEXT:
      return { ...state, entities: state.entities.filter(({ id }) => id !== action.id) };

    case SELECT_TEXT:
      return { ...state, selectedId: action.id };

    case REFRESH_TEXT:
      return patchEntity(state, action.id, ({ typed, last }) => ({
        typed: '',
        last: typed + last,
      }));

    case TYPE_ENTITIE:
      return patchEntity(state, action.id, ({ typed, last }) => ({
        typed: typed + last[0],
        last: last.substring(1),
      }));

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

export const addText = text => ({
  type: ADD_TEXT,
  text,
});

export const removeText = id => ({
  type: REMOVE_TEXT,
  id,
});

export const updateText = (id, text) => ({
  type: UPDATE_TEXT,
  id,
  text,
});

export const selectText = id => ({
  type: SELECT_TEXT,
  id,
});

export const refreshText = id => ({
  type: REFRESH_TEXT,
  id,
});

export const typeEntitie = id => ({
  type: TYPE_ENTITIE,
  id,
});

export const processAddText = data => (
  (dispatch, getState) => {
    const { text, select } = data;

    dispatch(addText(text));

    const { id } = _.last(getState().text.entities);

    const body = { text, id };

    if (select) {
      dispatch(selectText(id));
    }

    return dispatch(processAction(
      () => tempLocalStorage.path('text', getState().text),
      () => dispatch(fetchJSON('/text', { body })),
    ));
  }
);

export const processRemoveText = id => (
  (dispatch, getState) => {
    const wasSelected = getState().text.selectedId === id;

    dispatch(removeText(id));

    // the list is read back after the removal, not before: deleting the selected text
    // used to re-select the id that had just gone, and nothing stops you deleting the
    // last one, which leaves no id to fall back to at all
    if (wasSelected) {
      dispatch(selectText(_.get(getState().text.entities, [0, 'id'], null)));
    }

    return dispatch(processAction(
      () => tempLocalStorage.path('text', getState().text),
      () => dispatch(fetchJSON(`/text/${id}`, {
        method: 'DELETE',
      })),
    ));
  }
);

export const processUpdateText = (id, { text, select }) => (
  (dispatch, getState) => {
    const normalizedText = normalizeString(text);

    dispatch(updateText(id, normalizedText));

    const body = {
      action: 'change-text',
      text: normalizedText,
    };

    if (select) {
      dispatch(selectText(id));

      body.select = select;
    }

    return dispatch(processAction(
      () => {
        if (body.select) {
          tempCookie.path('text.selectedId', id);
        }

        tempLocalStorage.path('text.entities', getState().text.entities);
      },
      () => dispatch(fetchJSON(`/text/${id}`, {
        method: 'PATCH',
        body,
      })),
    ));
  });

export const processSelectText = id => (
  dispatch => {
    const selectedId = parseInt(id, 10);

    dispatch(selectText(selectedId));

    return dispatch(processAction(
      () => tempCookie.path('text.selectedId', selectedId),
      () => dispatch(fetchJSON(`/text/${id}`, {
        method: 'PATCH',
        body: {
          action: 'select',
        },
      })),
    ));
  });

export const processRefreshText = id => (
  (dispatch, getState) => {
    dispatch(refreshText(id));

    const { entities } = getState().text;

    return dispatch(processAction(
      () => tempLocalStorage.path('text.entities', entities),
      () => dispatch(fetchJSON(`/text/${id}`, {
        method: 'PATCH',
        body: {
          action: 'refresh',
        },
      })),
    ));
  }
);

const getSelectedText = ({ text: { entities, selectedId } }) => (
  _.find(entities, { id: selectedId })
);

export const updateCharToType = () => (dispatch, getState) => {
  const { last } = getSelectedText(getState());

  dispatch(setCharToType(last ? last[0] : null));
};

export const processTypeEntitiy = (() => {
  const deferredFetch = _.throttle(
    (dispatch, { id, typed }) => dispatch(fetchJSON(`/text/${id}`, {
      method: 'PATCH',
      body: {
        action: 'type',
        typed,
      },
    })),
    2000,
  );

  return id => (
    (dispatch, getState) => {
      dispatch(typeEntitie(id));

      const { entities } = getState().text;
      const text = _.find(entities, { id });

      return dispatch(processAction(
        () => tempLocalStorage.path('text.entities', entities),
        () => deferredFetch(dispatch, {
          id,
          typed: text.typed.length,
        }),
      ));
    }
  );
})();

export const typeTextMode = char => (dispatch, getState) => {
  const state = getState();
  const { id, last } = getSelectedText(state);

  const charToType = last[0];

  // the text is finished: the keypad still reacts, but there is nothing left to score
  if (!charToType) {
    dispatch(typeChar(char));

    return;
  }

  const hit = charToType === char;

  dispatch(typeChar(char, !hit));

  dispatch(addTouch(hit, char));

  if (hit) {
    dispatch(processTypeEntitiy(id));
  }

  const sessionStart = state.main.sessionStatistic.start;

  if (differenceInSeconds(Date.now(), sessionStart) > 10) {
    dispatch(processAddStatistic());
  }
};
