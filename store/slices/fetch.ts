import _ from 'lodash';
import Cookies from 'js-cookie';

import { defaults } from 'constants/defaultState';
import type { FetchState } from 'constants/defaultState';
import { tempCookie, tempLocalStorage } from 'utils';

import type {
  FetchActions,
  FetchResponse,
  RequestOptions,
  RequestParams,
  ResponseData,
  Slice,
  SliceApi,
} from '../types';

const initialState = (): FetchState => ({ ...defaults.fetch });

interface TokenPair {
  refresh: string;
  access: string;
}

export default ({ patch, reset, get }: SliceApi<'fetch'>): Slice<'fetch', FetchActions> => {
  const request = <T = ResponseData>(
    url: string,
    params?: RequestParams,
    opts?: RequestOptions,
  ): Promise<FetchResponse<T>> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    const options = opts || {};

    if (!options.withoutAuthorization) {
      headers.Authorization = `Bearer ${get().fetch.accessToken}`;
    }

    const newParams = _.merge({
      method: 'POST',
      headers,
    }, params);

    if (typeof newParams.body === 'object') {
      newParams.body = JSON.stringify(newParams.body);
    }

    let reformedUrl = url;

    if (!BROWSER) {
      reformedUrl = `http://localhost:5550${reformedUrl}`;
    }

    return fetch(reformedUrl, newParams as RequestInit)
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

  const refreshTokens = () => request<TokenPair>('/auth/tokens', {
    body: {
      token: get().fetch.refreshToken,
    },
  });

  return {
    fetch: initialState(),

    setFetchState: state => {
      if (state.refreshToken) {
        Cookies.set('tt_refresh', state.refreshToken);
      }

      if (state.accessToken) {
        Cookies.set('tt_access', state.accessToken);
      }

      if (state.anonymousToken) {
        Cookies.set('tt_anonymous', state.anonymousToken);
      }
      else if (_.isNull(state.anonymousToken)) {
        Cookies.remove('tt_anonymous');
      }

      patch(state);
    },

    clearFetchState: () => reset(initialState()),

    clearAppData: () => {
      Cookies.remove('tt_refresh');
      Cookies.remove('tt_access');
      Cookies.remove('tt_anonymous');

      tempCookie.clear();
      tempLocalStorage.clear();

      get().clearFetchState();
      get().clearMainState();
      get().clearUserState();
      get().clearSyllableState();
      get().clearTextState();
    },

    // retries once through /auth/tokens on a 401 and clears everything if that 401s
    // too, so prefer it over reaching for fetch directly
    fetchJSON: <T = ResponseData>(
      url: string,
      params?: RequestParams,
      opts?: RequestOptions,
    ): Promise<FetchResponse<T>> => request<T>(url, params, opts).then(response => {
      if (response.status !== 401) {
        return response;
      }

      return refreshTokens().then(refreshed => {
        const { status, ok, data } = refreshed;

        if (!ok) {
          if (status === 401) {
            get().setGlobalMessage('You are not authorized for this request');

            get().clearAppData();
          }

          return refreshed as unknown as FetchResponse<T>;
        }

        get().setFetchState({
          refreshToken: data.refresh,
          accessToken: data.access,
        });

        // during ssr the new pair has to reach the browser through the response
        // being built, since there is no document.cookie to write to
        const { responseFromServer } = opts || {};

        if (responseFromServer) {
          responseFromServer.cookie('tt_refresh', get().fetch.refreshToken!);
          responseFromServer.cookie('tt_access', get().fetch.accessToken!);
        }

        return get().fetchJSON<T>(url, params, opts);
      });
    }),

    getNewTokens: () => refreshTokens().then(refreshed => {
      const { status, ok, data } = refreshed;

      if (ok) {
        get().setFetchState({
          refreshToken: data.refresh,
          accessToken: data.access,
        });
      }
      else if (status === 401) {
        get().setGlobalMessage('You are not authorized for this request');

        get().clearAppData();
      }

      return refreshed;
    }),

    logOut: () => get().fetchJSON('/auth/logout', {
      body: {
        token: get().fetch.refreshToken,
      },
    }).then(res => {
      if (res.ok) {
        get().clearAppData();

        get().init();
      }
    }),
  };
};
