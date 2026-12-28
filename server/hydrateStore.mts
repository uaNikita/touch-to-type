// the store the browser wakes up with. the result travels down as the root route's loader data.

import {
  ANONYMOUS_ID, ANONYMOUS_STATE, COOKIE_MAX_AGE_MS, newAnonymousId,
} from 'constants/cookies';
import { defaults } from 'constants/defaultState';
import { createAppStore, serialize } from 'store';
import { actionsFor } from 'store/actions';
import { init, setData } from 'store/bootstrap';
import { createFetchActions } from 'store/slices/fetch';
import { mergeState } from 'utils';
import { decode } from 'utils/anonymousState';
import { DEFAULT_KEYBOARD, localeOf } from 'utils/locale';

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

  // only without a session. with one, the account says everything the cookie would, and the
  // cookie is only still there to be carried into it (below)
  if (fromCookie && !authUser) {
    objectsToMerge.push(fromCookie);
  }

  // a cookie that does not read at all holds nothing to keep or to carry, so it goes now rather
  // than riding on every request until something writes over it. one with a branch of the wrong
  // shape is not this: `decode` drops that branch and keeps the rest
  if (stateCookie && !fromCookie) {
    res.clearCookie(ANONYMOUS_STATE);
  }

  // a store of its own per request, never a module-level one — two visitors rendering at
  // the same time must not see each other's state. this one exists only to be serialised:
  // root.tsx builds the store the tree actually uses out of what comes back from here
  const store = createAppStore(mergeState(...objectsToMerge));

  if (authUser) {
    // an anonymous identity means nothing once the request carries a session. the email sign-in
    // form clears it itself, through clearAppData; a *Continue with Google* sign-in, or the
    // link in a verification email, never passes through that handler — it arrives as a fresh
    // document request — so the clearing belongs here, where every path arrives. only when it is
    // actually present, or every page a signed-in visitor loads would carry a Set-Cookie saying
    // nothing.
    //
    // the state cookie stays. its levels are half of what the browser offers the account once
    // the page is its own (`carryOver` in store/bootstrap.ts), and the scores in local storage
    // are the other half, which this side never sees. the browser clears it once the account
    // has answered
    if (req.cookies[ANONYMOUS_ID]) {
      res.clearCookie(ANONYMOUS_ID);
    }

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

    actionsFor(store, createFetchActions).setFetchState({ anonymousToken: token });
  }

  init(store);

  return serialize(store);
};

export default hydrateStore;
