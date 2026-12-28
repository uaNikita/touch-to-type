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

  // everything changed since the last request: a throttled call hands over only its newest
  // arguments, which would lose a setting changed in between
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

    // an anonymous visitor's run is written nowhere: /statistic is behind an account, so a copy
    // would be typing nobody is ever shown. not throttled, since that would drop the second of two
    // runs finishing close together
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
