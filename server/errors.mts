import { status as httpStatus } from 'http-status';
import _ from 'lodash';
import mongoose from 'mongoose';

import APIError from './utils/APIError.mts';

import type { Application, ErrorRequestHandler, RequestHandler } from 'express';

const notFound: RequestHandler = (req, res, next) => {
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

  if (err instanceof APIError) {
    error = err;
  }
  else if (err instanceof mongoose.Error.ValidationError) {
    const errors = _.mapValues(err.errors, (o: Error) => o.message);

    error = new APIError({
      message: 'validation error',
      status: httpStatus.BAD_REQUEST,
      errors,
    });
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
  app.use(notFound);
  app.use(handleError);
};

export default setupErrors;
