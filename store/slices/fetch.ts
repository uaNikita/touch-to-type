import * as _ from 'lodash-es';
import Cookies from 'js-cookie';

import { ANONYMOUS_ID, browserAttributes } from 'constants/cookies';
import { i18nFor } from 'constants/i18n';
import { defaults } from 'constants/defaultState';
import type { FetchState } from 'constants/defaultState';
import { requestJSON } from 'utils/api';
import { localeOf } from 'utils/locale';
import type { FetchResponse, RequestParams, ResponseData } from 'utils/api';

import { actionsFor, sliceWriter } from '../actions';
import { clearAppData, init } from '../bootstrap';
import { createMainActions } from './main';
import type { AppStore } from '../types';

export const initialState = (): FetchState => ({ ...defaults.fetch });

// only ever speaks in the browser, so the address bar says which language
const say = (key: 'messages.failed' | 'messages.signedOut') => (
  i18nFor(localeOf(window.location.pathname)).t(key)
);

export interface FetchActions {
  setFetchState: (state: Partial<FetchState>) => void;
  clearState: () => void;
  // clears everything on a 401, so prefer it to fetch. there is nothing to retry: better-auth
  // renews its own session
  fetchJSON: <T = ResponseData>(
    url: string,
    params?: RequestParams,
  ) => Promise<FetchResponse<T>>;
  logOut: () => Promise<void>;
}

export const createFetchActions = (store: AppStore): FetchActions => {
  const { patch, reset } = sliceWriter(store, 'fetch');

  const { setGlobalMessage } = actionsFor(store, createMainActions);

  const fetchJSON: FetchActions['fetchJSON'] = <T = ResponseData>(
    url: string,
    params?: RequestParams,
  ): Promise<FetchResponse<T>> => requestJSON<T>(url, params)
    .catch(error => {
      setGlobalMessage(say('messages.failed'));

      throw error;
    })
    .then(response => {
      // a 401 from better-auth's own routes is an answer, such as a password that does not match,
      // and not a lost session
      if (response.status === 401 && !url.startsWith('/api/auth/')) {
        // and back up again, or the board has no keys and Learn no lesson until a reload
        clearAppData(store);

        init(store);

        // last, since the clearing takes a message with everything else
        setGlobalMessage(say('messages.signedOut'));
      }

      return response;
    });

  return ({
    // not a credential: it is what the race socket knows an anonymous visitor by
    setFetchState: state => {
      if (state.anonymousToken) {
        // without the attributes this would be a session cookie, replacing the year-long one
        Cookies.set(ANONYMOUS_ID, state.anonymousToken, browserAttributes());
      }
      else if (_.isNull(state.anonymousToken)) {
        Cookies.remove(ANONYMOUS_ID);
      }

      patch(state);
    },

    clearState: () => reset(initialState()),

    fetchJSON,

    // the local half runs whatever the server answers: a refusal means the session was already gone
    logOut: () => fetchJSON('/api/auth/sign-out').then(() => {
      clearAppData(store);

      init(store);
    }),
  });
};
