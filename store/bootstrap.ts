import * as _ from 'lodash-es';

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
import { createUserActions } from './slices/user';
import type { AppStore, UserResponse } from './types';

// what the app does to itself as a whole: the only module that may reach into every domain

export const setData = (store: AppStore, { user, learn, history }: UserResponse) => {
  actionsFor(store, createUserActions).setUserState(user);

  actionsFor(store, createLearnActions).setProgress(learn);
  actionsFor(store, createLearnActions).setHistory(history.learn);
  actionsFor(store, createPracticeActions).setHistory(history.practice);
};

// the browser's way to the account. the server builds the same payload itself (hydrateStore)
export const getData = (store: AppStore) => actionsFor(store, createFetchActions)
  .fetchJSON<UserResponse>('/api/user', { method: 'GET' })
  .then(res => {
    if (res.ok) {
      setData(store, res.data);
    }

    return res;
  });

// runs during ssr as well, which is what puts the first lesson in the markup
export const init = (store: AppStore) => {
  actionsFor(store, createMainActions).getKeysFromKeyboard();

  actionsFor(store, createLearnActions).startNewLesson();
};

// a run in progress is spelled in the old layout's language, so each mode replaces its own here.
// not Race: its text is the server's, and shared with other people
export const changeKeyboard = (store: AppStore, keyboard: KeyboardName) => {
  actionsFor(store, createUserActions).processSetUserSettings({ keyboard });

  actionsFor(store, createMainActions).getKeysFromKeyboard();

  actionsFor(store, createLearnActions).startNewLesson();
  actionsFor(store, createPracticeActions).dropPassage();
};

// offers the account what this browser kept from before it: the settings, and every course's level
// and scores. the server takes only what the account has not made its own, so offering twice is
// harmless. answers whether anything was taken.
//
// the copy goes once the account has answered, and stays for the next page when no answer came
export const carryOver = (store: AppStore): Promise<boolean> => {
  const kept = anonymousState.get();

  if (_.isEmpty(kept)) {
    // letter scores can outlive the cookie, and without its levels they are not a course
    anonymousState.clear();

    return Promise.resolve(false);
  }

  // a layout nobody chose is not in the cookie: it is the one the page's language gives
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

// an anonymous visitor's letter scores are in local storage, which no render can read, so they join
// once the page is the browser's. the lesson the server dealt stands.
//
// a signed-in visitor's came with the page, and a copy from before the sign-in is offered to the
// account. when it takes any, the page loads again, since everything on it was drawn from the
// account as it was. that happens once: the copy is gone by then
export const restoreLetters = (store: AppStore) => {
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

  // the scores and not the level: under rules changed since, they can open a letter, and its card
  // would come up as the page loads, over a lesson without it. left alone, it opens when the next
  // lesson ends
  actionsFor(store, createLearnActions).setProgress(_.mapValues(progress, (course, language) => {
    const letters = kept[language as LanguageName]?.letters;

    return letters ? { ...course, letters } : course;
  }));
};

// everything the visitor holds in this browser. not `race`: a sign-out does not end a live race
export const clearAppData = (store: AppStore) => {
  anonymousState.clear();

  actionsFor(store, createMainActions).clearState();
  actionsFor(store, createUserActions).clearState();
  actionsFor(store, createFetchActions).clearState();
  actionsFor(store, createLearnActions).clearState();
  actionsFor(store, createPracticeActions).clearState();

  // what a first visit gets, which on /ru is the russian layout. not saved, since it is a default
  actionsFor(store, createUserActions).setUserState({
    keyboard: DEFAULT_KEYBOARD[localeOf(window.location.pathname)],
  });

  // only a full page load mints one otherwise, and the race socket refuses a visitor without it
  actionsFor(store, createFetchActions).setFetchState({ anonymousToken: newAnonymousId() });
};
