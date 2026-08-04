// what passport.authenticate('jwt') is to the old routes, better-auth is to these: the cookie
// carries a reference to a `session` row, so authenticating is a lookup rather than verifying a
// signature, and revoking a login is a delete.
//
// no self-HTTP either. the old stack's server-side reads went out through fetch to
// http://localhost:5550/user with a bearer header; getSession reads the request it was handed.

import { fromNodeHeaders } from 'better-auth/node';
import { status as httpStatus } from 'http-status';

import { auth } from '../../auth.mts';
import APIError from '../../utils/APIError.mts';

import type { SessionHandler, SessionUser } from '../../types.mts';

const sessionUser = async (headers: Headers) => {
  const session = await auth.api.getSession({ headers });

  return (session?.user ?? null) as SessionUser | null;
};

// the session for a request, or null. exported because hydrateStore needs exactly this and
// has no middleware chain to hang it on
export const getSessionUser = (headers: NodeJS.Dict<string | string[]>) => (
  sessionUser(fromNodeHeaders(headers))
);

// the same lookup for a route loader, which is handed a web Request and so already has the
// headers in the shape better-auth wants
export const getSessionUserFromRequest = ({ headers }: Request) => sessionUser(headers);

const authenticate: SessionHandler = (req, res, next) => {
  getSessionUser(req.headers)
    .then(authUser => {
      if (!authUser) {
        throw new APIError({
          message: httpStatus['401'],
          status: httpStatus.UNAUTHORIZED,
        });
      }

      req.authUser = authUser;

      next();
    })
    .catch(next);
};

export default authenticate;
