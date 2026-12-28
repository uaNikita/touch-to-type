// the practice mode's run in progress, and nothing else. this was the text mode's crud — add,
// remove, update, refresh, select, and a caret position saved to the server on every hit — and
// all of it went with the texts being anybody's: the catalogue is shipped content the server
// picks from, and a run is begun, typed and finished inside the browser.
//
// what that removes besides the actions: the optimistic local id that had to be renumbered when
// POST answered, the throttled `saveTyped`, and the two ways the same list could be read
// (postgres for a signed-in visitor, localStorage for everyone else). there is one catalogue,
// the same for everybody, and nobody holds a copy of it.

import * as _ from 'lodash-es';
import type { StoreApi } from 'zustand/vanilla';

import { defaults } from 'constants/defaultState';
import type { PracticeState } from 'constants/defaultState';
import { metricsOf, withRun } from 'constants/metrics';
import type { Run } from 'constants/metrics';
import type { CatalogueText } from 'constants/texts';
import { runFrom } from 'utils/session';

import { actionsFor, sliceWriter } from '../../actions';
import { createMainActions } from '../main';
import type { Slice, Store } from '../../types';

// cloned so that live state and constants/defaultState never share a nested object
const initialState = (): PracticeState => _.cloneDeep(defaults.practice);

// no set<Slice>State and no crud: the catalogue is not the store's to hold, and the run in
// progress is only ever begun and advanced from inside the browser. the one thing /api/user
// still hands this slice is the history of finished runs — it stopped carrying `text` when the
// texts stopped being anybody's
export interface PracticeActions {
  clearState: () => void;
  // a signed-in visitor's last passages, from typing_sessions, which the arrow is read from
  setHistory: (runs: Run[]) => void;
  // begins a run: the caret at the start of this text, and the session statistic zeroed
  startPassage: (text: Pick<CatalogueText, 'id' | 'content'>) => void;
  // puts a half-typed passage back to its first character, for a visitor leaving the page: the
  // surface that knew how long they were away goes with it, so the clock would charge them for it
  startPassageOver: () => void;
  // the text goes and nothing takes its place yet: the page asks for the next one. what has been
  // finished stays, and so do the figures read off it
  dropPassage: () => void;
  updateCharToType: () => void;
  typeCharacter: (character: string) => void;
}

export default (): Slice<'practice'> => ({ practice: initialState() });

// the mode's own actions, built over the store rather than kept in it. everything it reaches
// for through `core()` belongs to the core — the keypad, the session tally, the saved session
// — and the arrow only ever points that way: nothing in `main`, `user` or `fetch` knows this
// module exists
export const createPracticeActions = (store: StoreApi<Store>): PracticeActions => {
  const { getState } = store;

  const {
    addTouch, clearSessionStatistic, setCharToType, typeChar,
  } = actionsFor(store, createMainActions);

  const { patch, reset } = sliceWriter(store, 'practice');

  // the caret at the start and the session statistic zeroed, so a run is always measured from
  // its own first keystroke rather than from whatever the previous one left behind.
  //
  // a patch rather than a reset, and that is the whole of what `history` and `passages` need
  // to survive the next passage arriving: they are the reading the visitor is looking at while
  // typing it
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

      // the run is over and the next text has not arrived yet: the keypad still answers a
      // keystroke, but there is nothing left to score and the session is already written
      if (!charToType) {
        typeChar(character);

        return;
      }

      const hit = charToType === character;

      typeChar(character, !hit);

      // the character the text asked for comes first, so a typo is charged to the key that was
      // missed rather than to the one that turned up in its place
      addTouch(charToType, character);

      if (!hit) {
        return;
      }

      patch(practice => ({
        typed: practice.typed + practice.rest[0],
        rest: practice.rest.substring(1),
      }));

      // the last character ends the run, and the end of a run is the only thing that writes a
      // session now — no ten-second threshold, no throttle, no partial saves. nobody awaits this:
      // the component asks for the next text at the same moment, which is why that request
      // carries the finished id rather than trusting this to have landed
      if (rest.length === 1) {
        const run = runFrom(getState().main.sessionStatistic);

        // the finished passage joins the history, which is what the tiles read out
        if (run) {
          const finished = metricsOf(run);

          patch(practice => ({
            history: withRun(practice.history, finished),
            passages: practice.passages + 1,
          }));
        }

        getState().processAddStatistic({ mode: 'practice', textId: id });
      }
    },
  });
};
