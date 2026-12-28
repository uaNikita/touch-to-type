import * as _ from 'lodash-es';

// the one channel the browser talks to our own api through: request in, response out. what a
// response *means* is not here: a 401 clearing the app and a network error putting a message on
// screen are decisions about state, and live in store/slices/fetch.ts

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
  // for a request the page may be gone before it leaves, which the browser then sends anyway
  keepalive?: boolean;
}

// no Authorization header and no tokens anywhere: the session is an httpOnly cookie, and
// `credentials` is what sends it
export const requestJSON = <T = ResponseData>(
  url: string,
  params?: RequestParams,
): Promise<FetchResponse<T>> => {
  // the render reads the session and the rows directly, so a request from the server would
  // be unauthenticated and pointless, and node's fetch rejects a relative url outright,
  // which takes the process down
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

    // a 204 carries no body, so there is nothing to parse
    return {
      data: undefined as T,
      ok: response.ok,
      status: response.status,
    };
  });
};
