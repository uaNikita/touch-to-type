// v2 moved the code table off the module export onto a named `status`; the object
// itself is unchanged — both status.NOT_FOUND and status[404] still work
const { status: httpStatus } = require('http-status');

/**
 * Class representing an API error.
 * @extends ExtendableError
 */
class APIError extends Error {
  constructor(options) {
    const {
      message,
      errors,
    } = options;

    let {
      status,
    } = options;

    if (!status) {
      status = httpStatus.INTERNAL_SERVER_ERROR;
    }

    super(message);
    this.message = message;
    this.status = status;
    this.errors = errors;
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = APIError;
