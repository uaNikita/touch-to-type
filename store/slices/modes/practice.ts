// the practice mode's run in progress and the finished ones. the catalogue is not here: the server
// picks each text, and no copy of it reaches the browser

import * as _ from 'lodash-es';

import { defaults } from 'constants/defaultState';
import type { PracticeState } from 'constants/defaultState';
import { metricsOf, withRun } from 'constants/metrics';
import type { Run } from 'constants/metrics';
import type { CatalogueText } from 'constants/texts';
import { runFrom } from 'utils/session';

import { actionsFor, sliceWriter } from '../../actions';
import { createMainActions } from '../main';
import { createUserActions } from '../user';
import type { AppStore } from '../../types';

// cloned so that live state and constants/defaultState never share a nested object
export const initialState = (): PracticeState => _.cloneDeep(defaults.practice);

export interface PracticeActions {
  clearState: () => void;
  // a signed-in visitor's last passages, which the arrow is read from
  setHistory: (runs: Run[]) => void;
  // begins a run: the caret at the start, the session statistic zeroed
  startPassage: (text: Pick<CatalogueText, 'id' | 'content'>) => void;
  // puts a half-typed passage back to its first character when the visitor leaves the page: the
  // surface that would have taken their time away off the clock goes with it
  startPassageOver: () => void;
  // the text goes, and the page asks for the next one. the finished ones stay in `history`
  dropPassage: () => void;
  updateCharToType: () => void;
  typeCharacter: (character: string) => void;
}

// a mode may reach the core — `main`, `user`, `fetch` — and none of the three may reach a mode
export const createPracticeActions = (store: AppStore): PracticeActions => {
  const { getState } = store;

  const {
    addTouch, clearSessionStatistic, setCharToType, typeChar,
  } = actionsFor(store, createMainActions);

  const { processAddStatistic } = actionsFor(store, createUserActions);

  const { patch, reset } = sliceWriter(store, 'practice');

  // a patch rather than a reset: `history` and `passages` are what the visitor reads while typing
  const startPassage: PracticeActions['startPassage'] = ({ id, content }) => {
    clearSessionStatistic();

    patch({
      id,
      typed: '',
      rest: content,
    });
  };

  return ({
    clearState: () => reset(initialState()),

    setHistory: runs => patch({ history: runs.map(metricsOf) }),

    startPassage,

    startPassageOver: () => {
      const { id, typed, rest } = getState().practice;

      // a finished one stays finished: its id is what the next text is asked for with
      if (id !== null && rest) {
        startPassage({ id, content: typed + rest });
      }
    },

    dropPassage: () => patch({ id: null, typed: '', rest: '' }),

    updateCharToType: () => {
      const { rest } = getState().practice;

      setCharToType(rest ? rest[0] : null);
    },

    typeCharacter: character => {
      const { id, rest } = getState().practice;
      const charToType = rest[0];

      // the run is over and the next text has not arrived: the keypad answers, nothing is scored
      if (!charToType) {
        typeChar(character);

        return;
      }

      const hit = charToType === character;

      typeChar(character, !hit);

      // the character asked for comes first, so a typo is charged to the key that was missed
      addTouch(charToType, character);

      if (!hit) {
        return;
      }

      patch(practice => ({
        typed: practice.typed + practice.rest[0],
        rest: practice.rest.substring(1),
      }));

      if (rest.length === 1) {
        const run = runFrom(getState().main.sessionStatistic);

        if (run) {
          const finished = metricsOf(run);

          patch(practice => ({
            history: withRun(practice.history, finished),
            passages: practice.passages + 1,
          }));
        }

        // nobody awaits this: the page asks for the next text at the same moment, and sends the
        // finished id with that request rather than trusting this to have landed
        processAddStatistic({ mode: 'practice', textId: id });
      }
    },
  });
};
