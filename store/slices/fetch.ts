import * as _ from 'lodash-es';
import Cookies from 'js-cookie';
import type { StoreApi } from 'zustand/vanilla';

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
import type { Slice, Store } from '../types';

const initialState = (): FetchState => ({ ...defaults.fetch });

// the store has no tree to read a locale off. these only ever speak in the browser — requestJSON
// does nothing during a render — so the address bar is what says which language
const say = (key: 'messages.failed' | 'messages.signedOut') => (
  i18nFor(localeOf(window.location.pathname)).t(key)
);

export interface FetchActions {
  setFetchState: (state: Partial<FetchState>) => void;
  clearState: () => void;
  // sends the session cookie and clears everything on a 401, so prefer it over reaching for
  // fetch directly. there is nothing to retry: better-auth renews its own session
  fetchJSON: <T = ResponseData>(
    url: string,
    params?: RequestParams,
  ) => Promise<FetchResponse<T>>;
  logOut: () => Promise<void>;
}

export default (): Slice<'fetch'> => ({ fetch: initialState() });

export const createFetchActions = (store: StoreApi<Store>): FetchActions => {
  const { patch, reset } = sliceWriter(store, 'fetch');

  const { setGlobalMessage } = actionsFor(store, createMainActions);

  // the request itself is utils/api's; what is left here is the two things a response means
  // for the store. better-auth renews its own session cookie, so a 401 here means the session
  // is genuinely gone
  const fetchJSON: FetchActions['fetchJSON'] = <T = ResponseData>(
    url: string,
    params?: RequestParams,
  ): Promise<FetchResponse<T>> => requestJSON<T>(url, params)
    .catch(error => {
      setGlobalMessage(say('messages.failed'));

      throw error;
    })
    .then(response => {
      // a 401 from better-auth's own routes is an answer rather than a lost session — it is
      // what a password that did not match the address comes back as. treating it as one
      // signed the visitor out of the anonymous state they still had while they were only
      // mistyping a password, and said so in a message about a session they never had
      if (response.status === 401 && !url.startsWith('/api/auth/')) {
        // and back up again, as a sign-out does: wiped and left there, the board had no keys
        // and Learn no lesson until the page was reloaded
        clearAppData(store);

        init(store);

        // last, since the clearing takes a message with everything else
        setGlobalMessage(say('messages.signedOut'));
      }

      return response;
    });

  return ({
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

    clearState: () => reset(initialState()),

    fetchJSON,

    // the local half runs whatever the server answers: a refusal here means the session was
    // already gone, which is the one case where holding on to the signed-in state is worse
    // than the request having failed
    logOut: () => fetchJSON('/api/auth/sign-out').then(() => {
      clearAppData(store);

      init(store);
    }),
  });
};
