import _ from 'lodash';
import Cookies from 'js-cookie';

import { ANONYMOUS_ID, browserAttributes } from 'constants/cookies';
import { defaults } from 'constants/defaultState';
import type { FetchState } from 'constants/defaultState';
import { anonymousState } from 'utils';
import { requestJSON } from 'utils/api';
import type { FetchResponse, RequestParams, ResponseData } from 'utils/api';

import type { Slice, SliceApi } from '../types';

const initialState = (): FetchState => ({ ...defaults.fetch });

export interface FetchActions {
  setFetchState: (state: Partial<FetchState>) => void;
  clearFetchState: () => void;
  clearAppData: () => void;
  // sends the session cookie and clears everything on a 401, so prefer it over reaching for
  // fetch directly. there is nothing to retry any more: better-auth renews its own session,
  // where the old pair needed a round trip through /auth/tokens first
  fetchJSON: <T = ResponseData>(
    url: string,
    params?: RequestParams,
  ) => Promise<FetchResponse<T>>;
  logOut: () => Promise<void>;
}

export default ({ patch, reset, get }: SliceApi<'fetch'>): Slice<'fetch', FetchActions> => ({
  fetch: initialState(),

  // the only token left, and it is not a credential: races identify an anonymous
  // spectator by it, and the socket reads it from this cookie during the handshake
  setFetchState: state => {
    if (state.anonymousToken) {
      // the attributes matter even though the server is what normally mints this: written
      // bare it would be a session cookie, silently replacing the year-long one
      Cookies.set(ANONYMOUS_ID, state.anonymousToken, browserAttributes());
    }
    else if (_.isNull(state.anonymousToken)) {
      Cookies.remove(ANONYMOUS_ID);
    }

    patch(state);
  },

  clearFetchState: () => reset(initialState()),

  clearAppData: () => {
    Cookies.remove(ANONYMOUS_ID);

    anonymousState.clear();

    get().clearFetchState();
    get().clearMainState();
    get().clearUserState();
    get().clearLearnState();
    get().clearPracticeState();
  },

  // the request itself is utils/api's; what is left here is the two things a response means
  // for the store. there is nothing to retry any more — the old pair needed a refresh round
  // trip on a 401 and cleared everything if that failed too; better-auth renews its own
  // session cookie, so a 401 here means the session is genuinely gone
  fetchJSON: <T = ResponseData>(
    url: string,
    params?: RequestParams,
  ): Promise<FetchResponse<T>> => requestJSON<T>(url, params)
    .catch(error => {
      get().setGlobalMessage('Oops... something went wrong');

      throw error;
    })
    .then(response => {
      if (response.status === 401) {
        get().setGlobalMessage('You are not authorized for this request');

        get().clearAppData();
      }

      return response;
    }),

  logOut: () => get().fetchJSON('/api/auth/sign-out').then(res => {
    if (res.ok) {
      get().clearAppData();

      get().init();
    }
  }),
});
