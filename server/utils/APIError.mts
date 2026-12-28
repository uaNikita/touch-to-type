import type { APIErrorOptions, FieldErrors } from '../types.mts';

class APIError extends Error {
  status: number;

  errors?: FieldErrors;

  constructor(options: APIErrorOptions) {
    const {
      message,
      errors,
      status,
    } = options;

    // Error's own constructor turns an absent message into '', which is what errors.mts tests for
    super(message);
    this.status = status || 500;
    this.errors = errors;
    Error.captureStackTrace(this, this.constructor);
  }
}

export default APIError;
