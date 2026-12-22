// the store the browser wakes up with. this is what used to sit inline in index.mts ahead of
// renderToString, and every step of it is still the same one — what changed is that the result
// travels down as the root route's loader data instead of a `window.PRELOADED_STATE` script.

import {
  ANONYMOUS_ID, ANONYMOUS_STATE, COOKIE_MAX_AGE_MS, newAnonymousId,
} from 'constants/cookies';
import { defaults } from 'constants/defaultState';
import { DEFAULT_KEYBOARD } from 'constants/i18n';
import { createAppStore, serialize } from 'store';
import { init, setData } from 'store/bootstrap';
import { mergeState } from 'utils';
import { decode } from 'utils/anonymousState';
import { localeOf } from 'utils/locale';

import { getSessionUser } from './controllers/api/authenticate.mts';
import { hydrationPayload } from './controllers/api/user.mts';

import type { Request, Response } from 'express';
import type { PreloadedState, StoreData } from 'store/types';

const hydrateStore = async (req: Request, res: Response): Promise<PreloadedState> => {
  const anonymousId = req.cookies[ANONYMOUS_ID];
  const stateCookie = req.cookies[ANONYMOUS_STATE];

  // the session, read from the request that is already in hand
  const authUser = await getSessionUser(req.headers);

  // the leading {} keeps the result from being `defaults` itself when nothing else is
  // merged over it — the store must never alias the module-level constant. the page's language
  // picks the layout next, under the cookie and the account, which both say what was chosen
  const objectsToMerge: [Partial<StoreData>, ...object[]] = [
    {},
    defaults,
    { user: { keyboard: DEFAULT_KEYBOARD[localeOf(req.path)] } },
  ];

  // the same reader the browser uses, which is the point of it being exported: a cookie that
  // did not come out of anonymousState.ts is a visitor's own to send, and the two halves have
  // to agree about what a bad one means. it arrives on every request, so one that took the
  // render down would take every page down until the visitor thought to clear it themselves
  const fromCookie = stateCookie && decode(stateCookie);

  if (fromCookie) {
    objectsToMerge.push(fromCookie);
  }

  // a store of its own per request, never a module-level one — two visitors rendering at
  // the same time must not see each other's state. this one exists only to be serialised:
  // root.tsx builds the store the tree actually uses out of what comes back from here
  const store = createAppStore(mergeState(...objectsToMerge));

  const { setFetchState } = store.getState();

  if (authUser) {
    // an anonymous identity means nothing once the request carries a session, and left in the
    // browser it is a stale second copy of the settings waiting to be merged over defaults
    // again the next time there is no session. the email sign-in form clears both cookies
    // itself, through clearAppData; a *Continue with Google* sign-in never passes through
    // that handler — it comes back from google as a fresh document request — so the clearing
    // belongs here, where both paths arrive. only when one is actually present, or every page
    // a signed-in visitor loads would carry two Set-Cookie headers saying nothing
    [ANONYMOUS_ID, ANONYMOUS_STATE]
      .filter(name => req.cookies[name])
      .forEach(name => res.clearCookie(name));

    // the same payload GET /api/user answers with, built here rather than fetched — one
    // database round trip instead of an http request the process makes to itself
    setData(store, await hydrationPayload(authUser));
  }
  else {
    let token = anonymousId;

    if (!token) {
      token = newAnonymousId();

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

    // a cookie that does not read at all holds nothing to keep, so it goes now rather than
    // riding on every request until the next save writes over it. one with a branch of the
    // wrong shape is not this: `decode` drops that branch and keeps the rest
    if (stateCookie && !fromCookie) {
      res.clearCookie(ANONYMOUS_STATE);
    }

    setFetchState({ anonymousToken: token });
  }

  init(store);

  return serialize(store);
};

export default hydrateStore;
