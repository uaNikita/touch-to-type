const { status: httpStatus } = require('http-status');

import type { AuthedHandler } from '../../../types.cts';

const options: AuthedHandler = (req, res, next) => {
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

module.exports = {
  options,
};
