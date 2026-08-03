import _ from 'lodash';
import { differenceInSeconds } from 'date-fns';

import {
  tempCookie,
  tempLocalStorage,
  normalizeString,
  mergeState,
} from 'utils';

import { defaults, defaultsWhichCanBeOverwrittenByLS } from 'constants/defaultState';
import type { TextEntity, TextState } from 'constants/defaultState';

import type { Slice, SliceApi, TextActions } from '../../types';

// cloned so that live state and constants/defaultState never share a nested object
const initialState = (): TextState => _.cloneDeep(defaults.text);

const clearedState = (): TextState => _.cloneDeep({
  ...defaults.text,
  ...defaultsWhichCanBeOverwrittenByLS.text,
});

export default ({ patch, reset, get }: SliceApi<'text'>): Slice<'text', TextActions> => {
  // every entity update rewrites one element and leaves the rest alone, so the others
  // keep their reference and a container that reads them does not re-render
  const patchEntity = (id: number, update: (entity: TextEntity) => Partial<TextEntity>) => (
    patch(text => ({
      entities: (text.entities ?? []).map(entity => (
        entity.id === id ? { ...entity, ...update(entity) } : entity
      )),
    }))
  );

  const selectedText = () => {
    const { entities, selectedId } = get().text;

    return (entities ?? []).find(entity => entity.id === selectedId);
  };

  const saveTyped = _.throttle(
    (id: number, typed: number) => get().fetchJSON(`/api/text/${id}`, {
      method: 'PATCH',
      body: { action: 'type', typed },
    }),
    2000,
  );

  // the id used to be the client's: addText picked `last + 1` and POST /text stored it as
  // given. the column assigns it now, so a signed-in visitor's optimistic entity carries a
  // local id for as long as the request is in flight and is renumbered when it answers —
  // otherwise the next PATCH would address a row that does not exist.
  //
  // an anonymous visitor never posts, so their ids stay local for good, which is what the
  // localStorage copy has always held
  const adoptServerId = (localId: number, serverId: number) => {
    if (localId === serverId) {
      return;
    }

    patch(text => ({
      entities: (text.entities ?? []).map(entity => (
        entity.id === localId ? { ...entity, id: serverId } : entity
      )),
      selectedId: text.selectedId === localId ? serverId : text.selectedId,
    }));
  };

  return {
    text: initialState(),

    clearTextState: () => reset(clearedState()),

    setTextState: data => patch(text => mergeState(text, data)),

    addText: last => patch(text => {
      const entities = text.entities ?? [];

      return {
        entities: [...entities, {
          id: (_.last(entities)?.id ?? -1) + 1,
          typed: '',
          last,
        }],
      };
    }),

    removeText: id => patch(text => ({
      entities: (text.entities ?? []).filter(entity => entity.id !== id),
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

      const { id } = _.last(get().text.entities)!;

      if (select) {
        get().selectText(id);
      }

      return get().processAction(
        () => tempLocalStorage.path('text', get().text),
        () => get().fetchJSON<TextEntity>('/api/text', { body: { text, select } })
          .then(res => {
            if (res.ok && res.data) {
              adoptServerId(id, res.data.id);

              tempLocalStorage.path('text', get().text);
            }

            return res;
          }),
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
        () => get().fetchJSON(`/api/text/${id}`, { method: 'DELETE' }),
      );
    },

    processUpdateText: (id, { text, select }) => {
      const normalizedText = normalizeString(text);

      get().updateText(id, normalizedText);

      const body: { action: string; text: string; select?: boolean } = {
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
        () => get().fetchJSON(`/api/text/${id}`, { method: 'PATCH', body }),
      );
    },

    processSelectText: id => {
      const selectedId = _.isString(id) ? parseInt(id, 10) : id;

      get().selectText(selectedId);

      return get().processAction(
        () => tempCookie.path('text.selectedId', selectedId),
        () => get().fetchJSON(`/api/text/${id}`, {
          method: 'PATCH',
          body: { action: 'select' },
        }),
      );
    },

    processRefreshText: id => {
      get().refreshText(id);

      return get().processAction(
        () => tempLocalStorage.path('text.entities', get().text.entities),
        () => get().fetchJSON(`/api/text/${id}`, {
          method: 'PATCH',
          body: { action: 'refresh' },
        }),
      );
    },

    processTypeEntitiy: id => {
      get().typeEntitie(id);

      const entity = _.find(get().text.entities, { id })!;

      return get().processAction(
        () => tempLocalStorage.path('text.entities', get().text.entities),
        () => saveTyped(id, entity.typed.length),
      );
    },

    updateTextCharToType: () => {
      const { last } = selectedText()!;

      get().setCharToType(last ? last[0] : null);
    },

    typeTextMode: character => {
      const { id, last } = selectedText()!;
      const charToType = last[0];

      // the text is finished: the keypad still reacts, but there is nothing left to score
      if (!charToType) {
        get().typeChar(character);

        return;
      }

      const hit = charToType === character;

      get().typeChar(character, !hit);

      get().addTouch(hit, character);

      if (hit) {
        get().processTypeEntitiy(id);
      }

      if (differenceInSeconds(Date.now(), get().main.sessionStatistic.start!) > 10) {
        get().processAddStatistic();
      }
    },
  };
};
