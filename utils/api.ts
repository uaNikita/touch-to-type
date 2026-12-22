import * as _ from 'lodash-es';

// the one channel the browser talks to our own api through: it builds the request, parses the
// answer and hands both back. what a response *means* is deliberately not here — a 401 clearing
// the app and a network error putting a message on the screen are decisions about state, and
// they live in store/slices/fetch.ts with the state they touch. this module holds none, which
// is what lets anything import it without reaching for a store first.

// the api's json body. typing it per endpoint is its own job, and there is nothing to
// derive it from while the server answers plain json
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ResponseData = any;

export interface FetchResponse<T = ResponseData> {
  data: T;
  ok: boolean;
  status: number;
}

export interface RequestParams {
  method?: string;
  headers?: Record<string, string>;
  body?: unknown;
}

// no Authorization header and no tokens anywhere: the session is an httpOnly cookie
// better-auth sets, which javascript cannot read and therefore cannot leak. `credentials`
// is what sends it — fetch omits cookies by default on a cross-origin request and this
// makes the intent explicit for the same-origin one too
export const requestJSON = <T = ResponseData>(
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

  return fetch(url, newParams as RequestInit).then(response => {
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
  });
};
