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

import type { PracticeActions, Slice, SliceApi } from '../../types';

// cloned so that live state and constants/defaultState never share a nested object
const initialState = (): PracticeState => _.cloneDeep(defaults.practice);

export default (
  { patch, reset, get }: SliceApi<'practice'>,
): Slice<'practice', PracticeActions> => ({
  practice: initialState(),

  clearPracticeState: () => reset(initialState()),

  // the caret at the start and the session statistic zeroed, so a run is always measured from
  // its own first keystroke rather than from whatever the previous one left behind
  startPractice: ({ id, content }) => {
    get().zeroingStatic();

    reset({ id, typed: '', rest: content });
  },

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
      get().processAddStatistic({ mode: 'practice', textId: id });
    }
  },
});
