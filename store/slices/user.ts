import * as _ from 'lodash-es';

import { defaults } from 'constants/defaultState';
import type { UserState } from 'constants/defaultState';
import { anonymousState, mergeState } from 'utils';
import { sessionFrom } from 'utils/session';

import { actionsFor, sliceWriter } from '../actions';
import { createFetchActions } from './fetch';
import { createMainActions } from './main';
import type { AppStore, DeepPartial, SessionRun } from '../types';

// cloned so that live state and constants/defaultState never share a nested object
export const initialState = (): UserState => _.cloneDeep(defaults.user);

export interface UserActions {
  clearState: () => void;
  setUserState: (data: DeepPartial<UserState>) => void;
  processSetUserSettings: (settings: DeepPartial<UserState>) => Promise<unknown>;
  processAddStatistic: (run: SessionRun) => Promise<unknown>;
}

export const createUserActions = (store: AppStore): UserActions => {
  const { patch, reset } = sliceWriter(store, 'user');

  const { processAction } = actionsFor(store, createMainActions);
  const { fetchJSON } = actionsFor(store, createFetchActions);

  const setUserState: UserActions['setUserState'] = data => patch(user => mergeState(user, data));

  // each change carries only what it touched, so what is sent is everything piled up since the
  // last request. lodash hands a trailing call its newest arguments alone, and three settings
  // changed inside a second used to lose the one in the middle
  let pending: DeepPartial<UserState> = {};

  const flush = _.throttle(() => {
    const body = pending;

    pending = {};

    return fetchJSON('/api/user', { method: 'PATCH', body });
  }, 1000);

  const saveSettings = (settings: DeepPartial<UserState>) => {
    pending = mergeState(pending, settings);

    return flush();
  };

  // no throttle in front of the statistic save any more, and its absence is the point. the
  // client used to post the run it was in over and over as it went — every keystroke past the
  // tenth second — and 2000ms of throttling was what kept that from being a request per
  // character. a session is written once, when the run that produced it ends, and a throttle
  // there would *drop* the second of two runs finishing close together rather than smooth it

  return ({
    clearState: () => reset(initialState()),

    setUserState,

    processSetUserSettings: settings => {
      setUserState(settings);

      return processAction(
        () => anonymousState.assign({ user: settings }),
        () => saveSettings(settings),
      );
    },

    // called by whichever mode has just finished a run, and it says which mode it is rather
    // than leaving that to `user.mode` — only the Start buttons write that, so a visitor who
    // navigated to another mode would have their session filed under the previous one.
    //
    // what the row is made of is utils/session's; what is decided here is where it goes. a
    // visitor without an account writes nothing at all, which is the one place processAction's
    // two halves are not symmetrical. their sessions used to go to localStorage and be summed by
    // the browser on /statistic; that page is behind an account now, so keeping the copy would be
    // collecting typing nobody is ever shown
    processAddStatistic: ({ mode, textId }) => {
      const { user, main } = store.getState();

      const body = sessionFrom(
        { keyboard: user.keyboard, mode, textId },
        main.sessionStatistic,
      );

      if (!body) {
        return Promise.resolve();
      }

      return processAction(
        () => {},
        () => fetchJSON('/api/statistic', { body }),
      );
    },
  });
};
