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

import { defaults } from 'constants/defaultState';
import type { PracticeState } from 'constants/defaultState';
import { metricsOf } from 'constants/metrics';
import type { CatalogueText } from 'constants/texts';

import type { Slice, SliceApi } from '../../types';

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
  typePracticeMode: (character: string) => void;
}

export default (
  { patch, reset, get }: SliceApi<'practice'>,
): Slice<'practice', PracticeActions> => ({
  practice: initialState(),

  clearPracticeState: () => reset(initialState()),

  // the caret at the start and the session statistic zeroed, so a run is always measured from
  // its own first keystroke rather than from whatever the previous one left behind.
  //
  // a patch rather than a reset, and that is the whole of what `metrics`, `previous` and
  // `passages` need to survive the next passage arriving: they are the reading the visitor is
  // looking at while typing it
  startPractice: ({ id, content }) => {
    get().zeroingStatic();

    patch({
      id,
      typed: '',
      rest: content,
      run: { startedAt: null, typed: 0, mistakes: 0 },
    });
  },

  // a passage nobody has started typing has no clock to move
  discountPracticeRun: ms => patch(practice => (practice.run.startedAt === null ? {} : {
    run: { ...practice.run, startedAt: practice.run.startedAt + ms },
  })),

  updatePracticeCharToType: () => {
    const { rest } = get().practice;

    get().setCharToType(rest ? rest[0] : null);
  },

  typePracticeMode: character => {
    const { id, rest } = get().practice;
    const charToType = rest[0];

    // the run is over and the next text has not arrived yet: the keypad still answers a
    // keystroke, but there is nothing left to score and the session is already written
    if (!charToType) {
      get().typeChar(character);

      return;
    }

    const hit = charToType === character;

    get().typeChar(character, !hit);

    // the character the text asked for comes first, so a typo is charged to the key that was
    // missed rather than to the one that turned up in its place
    get().addTouch(charToType, character);

    // the metrics count every keystroke of *this passage*, spaces and typos included, and the
    // clock starts on the first of them — where the session's own clock spans the sitting.
    //
    // the run is read out of the slice as it stands rather than the copy taken at the top:
    // `addTouch` above may have pushed `startedAt` forward past a pause nobody typed through,
    // and writing the captured value back would undo that without a word
    patch(practice => ({
      run: {
        startedAt: practice.run.startedAt ?? Date.now(),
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
      const { startedAt, typed, mistakes } = get().practice.run;

      // the reading rolls one along: what was current becomes what the next passage is measured
      // against. a passage nobody typed leaves both alone — nothing happened to report
      if (startedAt !== null) {
        patch(practice => ({
          previous: practice.metrics,
          metrics: metricsOf({ typed, mistakes, ms: Date.now() - startedAt }),
          passages: practice.passages + 1,
        }));
      }

      get().processAddStatistic({ mode: 'practice', textId: id });
    }
  },
});
