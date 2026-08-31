// the store the browser wakes up with. this is what used to sit inline in index.mts ahead of
// renderToString, and every step of it is still the same one — what changed is that the result
// travels down as the root route's loader data instead of a `window.PRELOADED_STATE` script.

import crypto from 'node:crypto';

import LZString from 'lz-string';

import { ANONYMOUS_ID, ANONYMOUS_STATE, COOKIE_MAX_AGE_MS } from 'constants/cookies';
import { defaults } from 'constants/defaultState';
import { createAppStore, serialize } from 'store';
import { init, setData } from 'store/bootstrap';
import { mergeState } from 'utils';

import { getSessionUser } from './controllers/api/authenticate.mts';
import { hydrationPayload } from './controllers/api/user.mts';

import type { Request, Response } from 'express';
import type { PreloadedState, StoreData } from 'store/types';

// what an anonymous visitor's state cookie decompresses to, or null for anything that is not a
// json object. three things can go wrong and all three answer the same way — the defaults:
// LZString hands back null for a string it did not write, JSON.parse throws on one it did not
// either, and a cookie holding a bare number or an array would reach mergeState as something
// it cannot spread a slice out of
const readStateCookie = (cookie: string): Partial<StoreData> | null => {
  try {
    const json = LZString.decompressFromEncodedURIComponent(cookie);
    const state: unknown = json && JSON.parse(json);

    return state && typeof state === 'object' && !Array.isArray(state)
      ? state as Partial<StoreData>
      : null;
  }
  catch {
    return null;
  }
};

const hydrateStore = async (req: Request, res: Response): Promise<PreloadedState> => {
  const anonymousId = req.cookies[ANONYMOUS_ID];
  const stateCookie = req.cookies[ANONYMOUS_STATE];

  // the session, read from the request that is already in hand
  const authUser = await getSessionUser(req.headers);

  // the leading {} keeps the result from being `defaults` itself when nothing else is
  // merged over it — the store must never alias the module-level constant
  const objectsToMerge: [Partial<StoreData>, ...object[]] = [{}, defaults];

  // a cookie that did not come out of anonymousState.ts is a visitor's own to send, so nothing
  // here may throw: it arrives on every request, so one that took the render down would take
  // every page down until the visitor thought to clear it themselves
  const fromCookie = stateCookie && readStateCookie(stateCookie);

  if (fromCookie) {
    objectsToMerge.push(fromCookie);
  }

  // a store of its own per request, never a module-level one — two visitors rendering at
  // the same time must not see each other's state. this one exists only to be serialised:
  // root.tsx builds the store the tree actually uses out of what comes back from here
  const store = createAppStore(mergeState(...objectsToMerge));

  const { setFetchState } = store.getState();

  if (authUser) {
    // the same payload GET /api/user answers with, built here rather than fetched — one
    // database round trip instead of an http request the process makes to itself
    setData(store, await hydrationPayload(authUser));
  }
  else {
    let token = anonymousId;

    if (!token) {
      token = crypto.randomBytes(8).toString('hex');

      // express rather than a Set-Cookie out of the loader: this is a value the server
      // side mints, which is exactly what getLoadContext exists to pass along
      res.cookie(ANONYMOUS_ID, token, {
        maxAge: COOKIE_MAX_AGE_MS,
        sameSite: 'lax',
        // the request's own protocol, so http never gets a cookie the browser refuses to
        // store — which would mint a fresh id on every page. `trust proxy` in app.mts is
        // what makes this honest behind one
        secure: req.secure,
      });
    }

    setFetchState({ anonymousToken: token });
  }

  // initialize some parts of store, for example the learn mode's first lesson
  init(store);

  return serialize(store);
};

export default hydrateStore;
