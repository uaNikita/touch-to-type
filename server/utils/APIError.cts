// v2 moved the code table off the module export onto a named `status`; the object
// itself is unchanged — both status.NOT_FOUND and status[404] still work
const { status: httpStatus } = require('http-status');

import type { APIErrorOptions, FieldErrors } from '../types.cts';

/**
 * Class representing an API error.
 * @extends ExtendableError
 */
class APIError extends Error {
  status: number;

  errors?: FieldErrors;

  constructor(options: APIErrorOptions) {
    const {
      message,
      errors,
      status,
    } = options;

    // Error's own constructor is what assigns this.message, and it turns an absent
    // one into '' — which is what the error middleware already tests for
    super(message);
    this.status = status || httpStatus.INTERNAL_SERVER_ERROR;
    this.errors = errors;
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = APIError;
