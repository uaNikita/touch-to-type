// the store the browser wakes up with. the result travels down as the root route's loader data.

import {
  ANONYMOUS_ID, ANONYMOUS_STATE, COOKIE_MAX_AGE_MS, newAnonymousId,
} from 'constants/cookies';
import { defaults } from 'constants/defaultState';
import { createAppStore } from 'store';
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

  const authUser = await getSessionUser(req.headers);

  // the leading {} keeps the store from aliasing `defaults`. the page's language picks the layout
  // next, under the cookie and the account, which both say what was chosen
  const objectsToMerge: [Partial<StoreData>, ...object[]] = [
    {},
    defaults,
    { user: { keyboard: DEFAULT_KEYBOARD[localeOf(req.path)] } },
  ];

  // the same reader the browser uses, so that a bad cookie means one thing on both sides. a visitor
  // can send anything in it, and one that took the render down would take every page down until
  // they cleared it themselves
  const fromCookie = stateCookie && decode(stateCookie);

  // with a session, the account says everything the cookie would
  if (fromCookie && !authUser) {
    objectsToMerge.push(fromCookie);
  }

  // a cookie that does not read at all has nothing to keep, so it goes now rather than riding on
  // every request. one with a branch of the wrong shape is not this: `decode` drops that branch and
  // keeps the rest
  if (stateCookie && !fromCookie) {
    res.clearCookie(ANONYMOUS_STATE);
  }

  // one per request, never a module-level one: two visitors rendering at the same time must not see
  // each other's state. it exists only to be serialised, and root.tsx builds the store the tree
  // uses out of it
  const store = createAppStore(mergeState(...objectsToMerge));

  if (authUser) {
    // cleared here rather than in the sign-in form, since a google sign-in or the link in a
    // verification email arrives as a fresh document request. only when it is present, or every
    // page a signed-in visitor loads would carry a pointless Set-Cookie.
    //
    // the state cookie stays: its levels are half of what the browser offers the account
    // (`carryOver` in store/bootstrap.ts), and the browser clears it once the account has answered
    if (req.cookies[ANONYMOUS_ID]) {
      res.clearCookie(ANONYMOUS_ID);
    }

    // what GET /api/user answers with, built here rather than fetched from ourselves
    setData(store, await hydrationPayload(authUser));
  }
  else {
    let token = anonymousId;

    if (!token) {
      token = newAnonymousId();

      res.cookie(ANONYMOUS_ID, token, {
        maxAge: COOKIE_MAX_AGE_MS,
        sameSite: 'lax',
        // the request's own protocol, so http never gets a cookie the browser refuses to store,
        // which would mint a fresh id on every page. `trust proxy` in app.mts makes it honest
        // behind a proxy
        secure: req.secure,
      });
    }

    actionsFor(store, createFetchActions).setFetchState({ anonymousToken: token });
  }

  init(store);

  return store.getState();
};

export default hydrateStore;
