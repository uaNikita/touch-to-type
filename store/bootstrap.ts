import Cookies from 'js-cookie';
import type { StoreApi } from 'zustand/vanilla';

import { ANONYMOUS_ID } from 'constants/cookies';
import { anonymousState } from 'utils';

import { actionsFor } from './actions';
import { createLearnActions } from './slices/modes/learn';
import { createPracticeActions } from './slices/modes/practice';
import type { Store, UserResponse } from './types';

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
// they take the store rather than the state getter, because a domain that has moved its
// actions out is reached through `actionsFor` rather than through `get()`. `SliceApi` carries
// the same store, which is how the two callers inside the store — a 401 and a sign-out — hand
// it over.

// what GET /api/user answers with, handed to whichever domain owns each branch. it answers in
// slice shape, so there is nothing to reshape — the old /user returned a mongoose document with
// the modes nested a level shallower, and this bridged the two by mutating the response
export const setData = (store: StoreApi<Store>, { user, learn }: UserResponse) => {
  store.getState().setUserState(user);

  actionsFor(store, createLearnActions).setLearnProgress(learn);
};

// the browser's own hydration, on a reload after signing in. the server does not come through
// here: hydrateStore reads the session and the rows directly rather than making an http
// request to itself
export const getData = (store: StoreApi<Store>) => store.getState()
  .fetchJSON<UserResponse>('/api/user', { method: 'GET' })
  .then(res => {
    if (res.ok) {
      setData(store, res.data);
    }

    return res;
  });

// loads the keys for the active keyboard and builds the first lesson. runs during ssr as well
// — it is what puts a lesson in the markup the visitor first sees
export const init = (store: StoreApi<Store>) => {
  store.getState().getKeysFromKeyboard();

  actionsFor(store, createLearnActions).startNewLesson();
};

// everything the visitor holds, gone: the anonymous id, the cookie their settings live in, and
// every slice's state. `race` is deliberately absent, as it was when this was an action — a
// live socket and the race behind it are not the sign-out's to end
export const clearAppData = (store: StoreApi<Store>) => {
  Cookies.remove(ANONYMOUS_ID);

  anonymousState.clear();

  const { clearFetchState, clearMainState, clearUserState } = store.getState();

  clearFetchState();
  clearMainState();
  clearUserState();

  actionsFor(store, createLearnActions).clearLearnState();
  actionsFor(store, createPracticeActions).clearPracticeState();
};
