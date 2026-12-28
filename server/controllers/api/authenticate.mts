// the cookie carries a reference to a `session` row, so authenticating is a lookup rather than
// verifying a signature, and revoking a login is a delete

import { fromNodeHeaders } from 'better-auth/node';

import { auth } from '../../auth.mts';
import APIError from '../../utils/APIError.mts';

import type { SessionHandler, SessionUser } from '../../types.mts';

const sessionUser = async (headers: Headers) => {
  const session = await auth.api.getSession({ headers });

  return (session?.user ?? null) as SessionUser | null;
};

// exported for hydrateStore and the race sockets, which have no middleware chain to hang it on
export const getSessionUser = (headers: NodeJS.Dict<string | string[]>) => (
  sessionUser(fromNodeHeaders(headers))
);

// the same lookup for a route loader, which is handed a web Request
export const getSessionUserFromRequest = ({ headers }: Request) => sessionUser(headers);

const authenticate: SessionHandler = (req, res, next) => {
  getSessionUser(req.headers)
    .then(authUser => {
      if (!authUser) {
        throw new APIError({
          message: 'Unauthorized',
          status: 401,
        });
      }

      req.authUser = authUser;

      next();
    })
    .catch(next);
};

export default authenticate;
