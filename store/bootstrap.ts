import * as _ from 'lodash-es';
import type { StoreApi } from 'zustand/vanilla';

import { newAnonymousId } from 'constants/cookies';
import { anonymousState } from 'utils';
import { DEFAULT_KEYBOARD, localeOf } from 'utils/locale';
import type { KeyboardName, LanguageName } from 'constants/languages/types';
import type { ProgressByLanguage } from 'constants/learn';

import { actionsFor } from './actions';
import { createFetchActions } from './slices/fetch';
import { createMainActions } from './slices/main';
import { createLearnActions } from './slices/modes/learn';
import { createPracticeActions } from './slices/modes/practice';
import type { Store, UserResponse } from './types';

// what the application does to itself, as opposed to what a slice does to its own state.
//
// neither is a slice action: booting the app is not something `main` owns, and wiping every
// visitor-held thing is not something `fetch` does. a slice reaching sideways into five others
// through `get()` is the one shape the store cannot express as a dependency; here the reaching
// is the module's whole job, and it is the only one allowed to do it.
//
// they take the store rather than the state getter, because a domain that has moved its
// actions out is reached through `actionsFor` rather than through `get()`. `SliceApi` carries
// the same store, which is how the two callers inside the store — a 401 and a sign-out — hand
// it over.

// what GET /api/user answers with, handed to whichever domain owns each branch. it answers in
// slice shape, so there is nothing to reshape
export const setData = (store: StoreApi<Store>, { user, learn, history }: UserResponse) => {
  store.getState().setUserState(user);

  actionsFor(store, createLearnActions).setProgress(learn);
  actionsFor(store, createLearnActions).setHistory(history.learn);
  actionsFor(store, createPracticeActions).setHistory(history.practice);
};

// the browser's own hydration, on a reload after signing in. the server does not come through
// here: hydrateStore reads the session and the rows directly rather than making an http
// request to itself
export const getData = (store: StoreApi<Store>) => actionsFor(store, createFetchActions)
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
  actionsFor(store, createMainActions).getKeysFromKeyboard();

  actionsFor(store, createLearnActions).startNewLesson();
};

// the layout, and everything that follows from it. this is the one setting that reaches past
// its own paint: the keys the whole app types against come from it, and so does the language a
// run is spelled in — so a run in progress is one spelled in a language that is no longer being
// typed, and has to be replaced rather than left.
//
// it lives here because that fan-out is exactly what this module is for. it was three calls in
// `components/KeypadSettings`, which knew about Learn and not about Practice: switching layouts
// mid-passage left the visitor an english text on a russian board, and practice's own effect
// only asks for a new one once the current one is finished — which it now could not be, since
// the keys were gone. one place to register a mode is what stops the next one being forgotten.
//
// Race is deliberately absent. Its text is handed out by the server and shared with other
// people, so there is nothing here that could honestly replace it
export const changeKeyboard = (store: StoreApi<Store>, keyboard: KeyboardName) => {
  store.getState().processSetUserSettings({ keyboard });

  actionsFor(store, createMainActions).getKeysFromKeyboard();

  actionsFor(store, createLearnActions).startNewLesson();
  actionsFor(store, createPracticeActions).dropPassage();
};

// what this browser kept before its visitor had an account — the settings, every course's level
// and scores — offered to the account now that there is one. the server takes only what the
// account has not made its own (POST /api/user/carry says what that is), so offering it again, or
// to an account that has everything already, takes nothing. resolves with whether anything was
// taken.
//
// the copy goes once the account has answered, taken or refused, and stays when no answer came:
// then the next page offers it again
export const carryOver = (store: StoreApi<Store>): Promise<boolean> => {
  const kept = anonymousState.get();

  if (_.isEmpty(kept)) {
    // the scores in local storage can outlive the cookie, and without its levels they are not a
    // course anybody can take
    anonymousState.clear();

    return Promise.resolve(false);
  }

  // a visitor who never chose a layout typed on the one the page's language gives, which the cookie
  // does not write down. the page is in the language they signed up in
  const user = {
    keyboard: DEFAULT_KEYBOARD[localeOf(window.location.pathname)],
    ...(kept.user as object | undefined),
  };

  return actionsFor(store, createFetchActions)
    .fetchJSON<{ carried: boolean }>('/api/user/carry', { body: { ...kept, user } })
    .then(res => {
      if (res.ok || res.status === 400) {
        anonymousState.clear();
      }

      return res.ok && res.data.carried;
    })
    .catch(() => false);
};

// an anonymous visitor's letter scores are in local storage rather than in the cookie, so no
// render could read them: the lesson the server dealt stands as it was dealt, and the scores come
// in here, once the page is the browser's — the caps take their colours, and the next lesson is
// drawn by them.
//
// a signed-in visitor's came with the page, and what this browser still keeps from before the
// sign-in is offered to the account first. when the account takes any of it, the page is loaded
// again: the board, the lesson, the theme and the level the new-letter card watches were all drawn
// from the account as it was, and a second render is the one way to change them all at once. it
// happens once in an account's life, since the copy is gone by then
export const restoreLetters = (store: StoreApi<Store>) => {
  if (store.getState().user.email) {
    carryOver(store).then(carried => {
      if (carried) {
        window.location.reload();
      }
    });

    return;
  }

  const { learn } = anonymousState.get() as { learn?: { progress?: Partial<ProgressByLanguage> } };
  const kept = learn?.progress;

  if (!kept) {
    return;
  }

  const { progress } = store.getState().learn;

  // the scores and nothing else. read under rules changed since they were saved they can open a
  // letter, and the level they would then carry is not the one the page was drawn and dealt at:
  // raised here, the new letter's card would come up as the page loads and over a lesson without
  // it, and the next lesson would find no rise to build around. kept as drawn, it opens with the
  // next finished lesson, which is the way a letter opens
  actionsFor(store, createLearnActions).setProgress(_.mapValues(progress, (course, language) => {
    const letters = kept[language as LanguageName]?.letters;

    return letters ? { ...course, letters } : course;
  }));
};

// everything the visitor holds, gone: the anonymous id, the cookie their settings live in and the
// storage their letter scores do, and every slice's state. `race` is deliberately absent, as it
// was when this was an action — a live socket and the race behind it are not the sign-out's to end
export const clearAppData = (store: StoreApi<Store>) => {
  anonymousState.clear();

  const { clearUserState, setUserState } = store.getState();
  const { clearState, setFetchState } = actionsFor(store, createFetchActions);

  clearState();
  actionsFor(store, createMainActions).clearState();
  clearUserState();

  // back to what a first visit gets, which on /ru is the russian layout rather than the english
  // one `defaults` holds. only ever in the browser — a sign-out or a lost session — so the
  // address bar is what says which language the page is in. not saved: it is a default
  setUserState({ keyboard: DEFAULT_KEYBOARD[localeOf(window.location.pathname)] });

  // a fresh id rather than none. only a full page load mints one otherwise, and until then the
  // race socket refused the visitor — /race sat on its loader for good after a sign-out
  setFetchState({ anonymousToken: newAnonymousId() });

  actionsFor(store, createLearnActions).clearState();
  actionsFor(store, createPracticeActions).clearState();
};
