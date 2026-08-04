import { status as httpStatus } from 'http-status';

import APIError from './utils/APIError.mts';
import log, { errorFields } from './utils/log.mts';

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

// a status is trusted only if it is one, and in range. express's own body parser throws a
// SyntaxError carrying `status: 400` on a malformed json body, which is worth honouring;
// anything else is a 500 whatever it claims about itself
const asStatus = (value: unknown): number | null => (
  typeof value === 'number' && Number.isInteger(value) && value >= 400 && value < 600
    ? value
    : null
);

// four parameters is what marks this as express's error handler, and the shape has to
// be declared rather than inferred — the overload express picks from an inline arrow
// is the three-parameter one
const handleError: ErrorRequestHandler = (err, req, res, next) => {
  // once a response has begun there is no json left to send, and express's own handler is
  // the only thing that can close the connection properly from here
  if (res.headersSent) {
    next(err);

    return;
  }

  const requestId = res.locals.requestId as string | undefined;
  const where = { requestId, method: req.method, path: req.originalUrl };

  // an APIError is a decision a controller made, so its message was written for whoever asked
  // and goes back verbatim. that is not a fault of ours, hence info rather than error
  if (err instanceof APIError) {
    log.info('request refused', { ...where, status: err.status, reason: err.message });

    res.status(err.status).json({
      ...(err.message ? { message: err.message } : {}),
      ...(err.errors ? { errors: err.errors } : {}),
    });

    return;
  }

  // everything else is ours and unexpected, and it used to be handled the wrong way round in
  // both halves: `err.message` went to the client — so a failing query answered the browser in
  // postgres's own wording — and nothing was logged, so there was no trace left to investigate
  // it with. mongoose's ValidationError was normalised here too; nothing produces one now.
  const status = asStatus((err as { status?: unknown }).status)
    ?? asStatus((err as { statusCode?: unknown }).statusCode)
    ?? httpStatus.INTERNAL_SERVER_ERROR;

  log.error('request failed', { ...where, status, ...errorFields(err) });

  // the id is the whole point of answering anything: it is in this body, in the X-Request-Id
  // header and in the log line above, so a report of "it broke" can be found
  res.status(status).json({
    message: httpStatus[status as keyof typeof httpStatus] ?? 'Internal Server Error',
    requestId,
  });
};

const setupErrors = (app: Application) => {
  app.use(handleError);
};

export default setupErrors;
