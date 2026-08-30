// the practice mode's run in progress, and nothing else. this was the text mode's crud — add,
// remove, update, refresh, select, and a caret position saved to the server on every hit — and
// all of it went with the texts being anybody's: the catalogue is shipped content the server
// picks from, and a run is begun, typed and finished inside the browser.
//
// what that removes besides the actions: the optimistic local id that had to be renumbered when
// POST answered, the throttled `saveTyped`, and the two ways the same list could be read
// (postgres for a signed-in visitor, localStorage for everyone else). there is one catalogue,
// the same for everybody, and nobody holds a copy of it.

import _ from 'lodash';
import type { StoreApi } from 'zustand/vanilla';

import { defaults } from 'constants/defaultState';
import type { PracticeState } from 'constants/defaultState';
import { metricsOf } from 'constants/metrics';
import type { CatalogueText } from 'constants/texts';

import type { Slice, Store } from '../../types';

// cloned so that live state and constants/defaultState never share a nested object
const initialState = (): PracticeState => _.cloneDeep(defaults.practice);

// no set<Slice>State and no crud: the catalogue is not the store's to hold, and the run in
// progress is only ever begun and advanced from inside the browser. nothing merges into this
// slice from outside any more — /api/user stopped carrying `text` when the texts stopped
// being anybody's
export interface PracticeActions {
  clearPracticeState: () => void;
  // begins a run: the caret at the start of this text, and the session statistic zeroed
  startPractice: (text: Pick<CatalogueText, 'id' | 'content'>) => void;
  updatePracticeCharToType: () => void;
  // pushes this passage's clock forward past time the surface was not listening
  discountPracticeRun: (ms: number) => void;
  // the surface was away for `ms`. the session's clock is the core's and this passage's is
  // ours, so this moves one and asks for the other — which is the whole of why the core no
  // longer reaches into the modes to do it. `useTypingLoop` is handed this one
  discountPracticeAway: (ms: number) => void;
  typePracticeMode: (character: string) => void;
}

export default (): Slice<'practice'> => ({ practice: initialState() });

// the mode's own actions, built over the store rather than kept in it. everything it reaches
// for through `core()` belongs to the core — the keypad, the session tally, the saved session
// — and the arrow only ever points that way: nothing in `main`, `user` or `fetch` knows this
// module exists
export const createPracticeActions = (store: StoreApi<Store>): PracticeActions => {
  const core = store.getState;

  const patch = (
    value: Partial<PracticeState> | ((slice: PracticeState) => Partial<PracticeState>),
  ) => store.setState(state => ({
    practice: {
      ...state.practice,
      ...(_.isFunction(value) ? value(state.practice) : value),
    },
  }));

  const reset = (value: PracticeState) => store.setState({ practice: value });

  // a passage nobody has started typing has no clock to move. a plain const because the away
  // handler below calls it — siblings reach each other directly here, where inside the store
  // they had to go back through `get()`
  const discountPracticeRun = (ms: number) => patch(
    practice => (practice.run.startedAt === null ? {} : {
      run: { ...practice.run, startedAt: practice.run.startedAt + ms },
    }),
  );

  return ({
    clearPracticeState: () => reset(initialState()),

    // the caret at the start and the session statistic zeroed, so a run is always measured from
    // its own first keystroke rather than from whatever the previous one left behind.
    //
    // a patch rather than a reset, and that is the whole of what `metrics`, `previous` and
    // `passages` need to survive the next passage arriving: they are the reading the visitor is
    // looking at while typing it
    startPractice: ({ id, content }) => {
      core().zeroingStatic();

      patch({
        id,
        typed: '',
        rest: content,
        run: { startedAt: null, typed: 0, mistakes: 0 },
      });
    },

    discountPracticeRun,

    discountPracticeAway: ms => {
      core().discountAwayTime(ms);

      discountPracticeRun(ms);
    },

    updatePracticeCharToType: () => {
      const { rest } = core().practice;

      core().setCharToType(rest ? rest[0] : null);
    },

    typePracticeMode: character => {
      const { id, rest } = core().practice;
      const charToType = rest[0];

      // the run is over and the next text has not arrived yet: the keypad still answers a
      // keystroke, but there is nothing left to score and the session is already written
      if (!charToType) {
        core().typeChar(character);

        return;
      }

      const hit = charToType === character;

      core().typeChar(character, !hit);

      // the character the text asked for comes first, so a typo is charged to the key that was
      // missed rather than to the one that turned up in its place
      // whatever `addTouch` found was a pause rather than a keystroke has come off the session's
      // clock already; this passage's is ours to move by the same amount
      const discounted = core().addTouch(charToType, character);

      // the metrics count every keystroke of *this passage*, spaces and typos included, and the
      // clock starts on the first of them — where the session's own clock spans the sitting.
      //
      // a run that starts on this very keystroke has no pause behind it to discount, which is
      // why the two branches are not one expression
      patch(practice => ({
        run: {
          startedAt: practice.run.startedAt === null
            ? Date.now()
            : practice.run.startedAt + discounted,
          typed: practice.run.typed + 1,
          mistakes: practice.run.mistakes + (hit ? 0 : 1),
        },
      }));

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
        const { startedAt, typed, mistakes } = core().practice.run;

        // the reading rolls one along: what was current becomes what the next passage is measured
        // against. a passage nobody typed leaves both alone — nothing happened to report
        if (startedAt !== null) {
          patch(practice => ({
            previous: practice.metrics,
            metrics: metricsOf({ typed, mistakes, ms: Date.now() - startedAt }),
            passages: practice.passages + 1,
          }));
        }

        core().processAddStatistic({ mode: 'practice', textId: id });
      }
    },
  });
};
