import { status as httpStatus } from 'http-status';
import _ from 'lodash';

import APIError from './utils/APIError.mts';

import type { Application, ErrorRequestHandler, RequestHandler } from 'express';

// mounted under /api by controllers/index.mts, where an unmatched path has to answer json
// rather than fall through to the react-router handler and be given the 404 page
export const notFound: RequestHandler = (req, res, next) => {
  const apiError = new APIError({
    message: 'API not found',
    status: httpStatus.NOT_FOUND,
  });

  next(apiError);
};

// four parameters is what marks this as express's error handler, and the shape has to
// be declared rather than inferred — the overload express picks from an inline arrow
// is the three-parameter one
const handleError: ErrorRequestHandler = (err, req, res, next) => {
  let error;

  // mongoose's ValidationError used to be normalised into a field-error APIError here.
  // nothing produces one any more: the controllers validate what they accept and throw
  // APIError themselves, and postgres refuses the rest with a constraint
  if (err instanceof APIError) {
    error = err;
  }
  else {
    error = new APIError({
      message: err.message,
      status: err.status,
    });
  }

  if (error) {
    const {
      message,
      errors,
      status,
    } = error;

    res
      .status(status)
      .json(_.assign({},
        message && { message },
        errors && { errors }));
  }
  else {
    // for eslint only
    next();
  }
};

const setupErrors = (app: Application) => {
  app.use(handleError);
};

export default setupErrors;
