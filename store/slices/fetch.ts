import _ from 'lodash';
import Cookies from 'js-cookie';

import { ANONYMOUS_ID, browserAttributes } from 'constants/cookies';
import { defaults } from 'constants/defaultState';
import type { FetchState } from 'constants/defaultState';
import { anonymousState } from 'utils';

import type {
  FetchActions,
  FetchResponse,
  RequestParams,
  ResponseData,
  Slice,
  SliceApi,
} from '../types';

const initialState = (): FetchState => ({ ...defaults.fetch });

export default ({ patch, reset, get }: SliceApi<'fetch'>): Slice<'fetch', FetchActions> => {
  // no Authorization header and no tokens in the store: the session is an httpOnly cookie
  // better-auth sets, which javascript cannot read and therefore cannot leak. `credentials`
  // is what sends it — fetch omits cookies by default on a cross-origin request and this
  // makes the intent explicit for the same-origin one too
  const request = <T = ResponseData>(
    url: string,
    params?: RequestParams,
  ): Promise<FetchResponse<T>> => {
    // this is the browser's channel and nothing else. the render reads the session and the
    // rows directly, so a request from the server would be unauthenticated and pointless —
    // and node's fetch rejects a relative url outright, which takes the process down rather
    // than failing the one request. the old code papered over it by rewriting the url to
    // http://localhost:5550, which made the server talk to itself
    if (import.meta.env.SSR) {
      return Promise.resolve({ data: undefined as T, ok: false, status: 0 });
    }

    const newParams = _.merge({
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
    }, params);

    if (typeof newParams.body === 'object') {
      newParams.body = JSON.stringify(newParams.body);
    }

    return fetch(url, newParams as RequestInit)
      .then(response => {
        const contentType = response.headers.get('content-type');

        if (contentType && contentType.includes('application/json')) {
          return response.json()
            .then(data => ({
              data,
              ok: response.ok,
              status: response.status,
            }));
        }

        // a 204 carries no body and no content-type, so there is nothing to parse. the
        // shape stays the same either way, and a caller of one of those endpoints only
        // ever looks at ok and status
        return {
          data: undefined as T,
          ok: response.ok,
          status: response.status,
        };
      })
      .catch(error => {
        get().setGlobalMessage('Oops... something went wrong');

        throw error;
      });
  };

  return {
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

    // there is nothing to retry any more. the old pair needed a refresh round trip on a 401
    // and cleared everything if that failed too; better-auth renews its own session cookie,
    // so a 401 here means the session is genuinely gone
    fetchJSON: <T = ResponseData>(
      url: string,
      params?: RequestParams,
    ): Promise<FetchResponse<T>> => request<T>(url, params).then(response => {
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
  };
};
