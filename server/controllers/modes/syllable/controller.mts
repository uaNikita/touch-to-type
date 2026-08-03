import { status as httpStatus } from 'http-status';

import type { AuthedHandler } from '../../../types.mts';

export const options: AuthedHandler = (req, res, next) => {
  const {
    user,
    body,
  } = req;

  user.set({
    modes: {
      syllable: body,
    },
  });

  user.save()
    .then(() => res.json(httpStatus[200]))
    .catch((e: Error) => next(e));
};
