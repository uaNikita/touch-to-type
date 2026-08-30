import Cookies from 'js-cookie';

import { ANONYMOUS_ID } from 'constants/cookies';
import { anonymousState } from 'utils';

import type { Store } from './types';

// what the application does to itself, as opposed to what a slice does to its own state.
//
// both of these used to be actions — `init` in the main slice, `clearAppData` in the fetch one
// — and neither belonged there: booting the app is not something `main` owns, and wiping every
// visitor-held thing is not something `fetch` does. What made them worth moving is the
// direction they pointed. A slice reaching sideways into five others through `get()` is the
// one shape the store cannot express as a dependency, so nothing could say that `learn` sits
// above `main` rather than beside it. Here the reaching is the module's whole job, and it is
// the only one allowed to do it.
//
// they take the state getter rather than the store, because a slice action has one and the
// two callers inside the store are a 401 and a sign-out.

type GetState = () => Store;

// loads the keys for the active keyboard and builds the first lesson. runs during ssr as well
// — it is what puts a lesson in the markup the visitor first sees
export const init = (get: GetState) => {
  get().getKeysFromKeyboard();

  get().startNewLesson();
};

// everything the visitor holds, gone: the anonymous id, the cookie their settings live in, and
// every slice's state. `race` is deliberately absent, as it was when this was an action — a
// live socket and the race behind it are not the sign-out's to end
export const clearAppData = (get: GetState) => {
  Cookies.remove(ANONYMOUS_ID);

  anonymousState.clear();

  const {
    clearFetchState, clearMainState, clearUserState, clearLearnState, clearPracticeState,
  } = get();

  clearFetchState();
  clearMainState();
  clearUserState();
  clearLearnState();
  clearPracticeState();
};
