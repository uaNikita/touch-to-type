import _ from 'lodash';
import { differenceInSeconds } from 'date-fns';

import {
  tempCookie,
  tempLocalStorage,
  normalizeString,
  mergeState,
} from 'utils';

import { defaults, defaultsWhichCanBeOverwrittenByLS } from 'constants/defaultState';

// cloned so that live state and Constants/defaultState never share a nested object
const initialState = () => _.cloneDeep(defaults.text);

const clearedState = () => _.cloneDeep({
  ...defaults.text,
  ...defaultsWhichCanBeOverwrittenByLS.text,
});

export default ({ patch, reset, get }) => {
  // every entity update rewrites one element and leaves the rest alone, so the others
  // keep their reference and a container that reads them does not re-render
  const patchEntity = (id, update) => patch(text => ({
    entities: text.entities.map(entity => (
      entity.id === id ? { ...entity, ...update(entity) } : entity
    )),
  }));

  const selectedText = () => {
    const { entities, selectedId } = get().text;

    return _.find(entities, { id: selectedId });
  };

  const saveTyped = _.throttle(
    (id, typed) => get().fetchJSON(`/text/${id}`, {
      method: 'PATCH',
      body: { action: 'type', typed },
    }),
    2000,
  );

  return {
    text: initialState(),

    clearTextState: () => reset(clearedState()),

    setTextState: data => patch(text => mergeState(text, data)),

    addText: last => patch(text => ({
      entities: [...text.entities, {
        id: _.last(text.entities).id + 1,
        typed: '',
        last,
      }],
    })),

    removeText: id => patch(text => ({
      entities: text.entities.filter(entity => entity.id !== id),
    })),

    updateText: (id, last) => patchEntity(id, () => ({ typed: '', last })),

    selectText: id => patch({ selectedId: id }),

    refreshText: id => patchEntity(id, ({ typed, last }) => ({
      typed: '',
      last: typed + last,
    })),

    typeEntitie: id => patchEntity(id, ({ typed, last }) => ({
      typed: typed + last[0],
      last: last.substring(1),
    })),

    processAddText: ({ text, select }) => {
      get().addText(text);

      const { id } = _.last(get().text.entities);

      if (select) {
        get().selectText(id);
      }

      return get().processAction(
        () => tempLocalStorage.path('text', get().text),
        () => get().fetchJSON('/text', { body: { text, id } }),
      );
    },

    processRemoveText: id => {
      const wasSelected = get().text.selectedId === id;

      get().removeText(id);

      // the list is read back after the removal, not before: deleting the selected
      // text used to re-select the id that had just gone, and nothing stops you
      // deleting the last one, which leaves no id to fall back to at all
      if (wasSelected) {
        get().selectText(_.get(get().text.entities, [0, 'id'], null));
      }

      return get().processAction(
        () => tempLocalStorage.path('text', get().text),
        () => get().fetchJSON(`/text/${id}`, { method: 'DELETE' }),
      );
    },

    processUpdateText: (id, { text, select }) => {
      const normalizedText = normalizeString(text);

      get().updateText(id, normalizedText);

      const body = {
        action: 'change-text',
        text: normalizedText,
      };

      if (select) {
        get().selectText(id);

        body.select = select;
      }

      return get().processAction(
        () => {
          if (body.select) {
            tempCookie.path('text.selectedId', id);
          }

          tempLocalStorage.path('text.entities', get().text.entities);
        },
        () => get().fetchJSON(`/text/${id}`, { method: 'PATCH', body }),
      );
    },

    processSelectText: id => {
      const selectedId = parseInt(id, 10);

      get().selectText(selectedId);

      return get().processAction(
        () => tempCookie.path('text.selectedId', selectedId),
        () => get().fetchJSON(`/text/${id}`, {
          method: 'PATCH',
          body: { action: 'select' },
        }),
      );
    },

    processRefreshText: id => {
      get().refreshText(id);

      return get().processAction(
        () => tempLocalStorage.path('text.entities', get().text.entities),
        () => get().fetchJSON(`/text/${id}`, {
          method: 'PATCH',
          body: { action: 'refresh' },
        }),
      );
    },

    processTypeEntitiy: id => {
      get().typeEntitie(id);

      const entity = _.find(get().text.entities, { id });

      return get().processAction(
        () => tempLocalStorage.path('text.entities', get().text.entities),
        () => saveTyped(id, entity.typed.length),
      );
    },

    updateTextCharToType: () => {
      const { last } = selectedText();

      get().setCharToType(last ? last[0] : null);
    },

    typeTextMode: char => {
      const { id, last } = selectedText();
      const charToType = last[0];

      // the text is finished: the keypad still reacts, but there is nothing left to score
      if (!charToType) {
        get().typeChar(char);

        return;
      }

      const hit = charToType === char;

      get().typeChar(char, !hit);

      get().addTouch(hit, char);

      if (hit) {
        get().processTypeEntitiy(id);
      }

      if (differenceInSeconds(Date.now(), get().main.sessionStatistic.start) > 10) {
        get().processAddStatistic();
      }
    },
  };
};
