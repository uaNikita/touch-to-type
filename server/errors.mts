import { STATUS_CODES } from 'node:http';

import APIError from './utils/APIError.mts';
import log, { errorFields } from './utils/log.mts';

import type { Application, ErrorRequestHandler, RequestHandler } from 'express';

// mounted under /api by controllers/index.mts, or an unmatched path there would get the 404 page
export const notFound: RequestHandler = (req, res, next) => {
  const apiError = new APIError({
    message: 'API not found',
    status: 404,
  });

  next(apiError);
};

// express's own body parser throws a SyntaxError carrying `status: 400` on a malformed json body,
// which is worth honouring. anything out of range is a 500 whatever it claims about itself
const asStatus = (value: unknown): number | null => (
  typeof value === 'number' && Number.isInteger(value) && value >= 400 && value < 600
    ? value
    : null
);

// four parameters are what marks this as express's error handler, and the type has to be declared:
// from an inline arrow express picks the three-parameter overload
const handleError: ErrorRequestHandler = (err, req, res, next) => {
  // once a response has begun, only express's own handler can close the connection properly
  if (res.headersSent) {
    next(err);

    return;
  }

  const requestId = res.locals.requestId as string | undefined;
  const where = { requestId, method: req.method, path: req.originalUrl };

  // a decision a controller made, so its message was written for whoever asked and goes back
  // verbatim. not a fault of ours, hence info rather than error
  if (err instanceof APIError) {
    log.info('request refused', { ...where, status: err.status, reason: err.message });

    res.status(err.status).json({
      ...(err.message ? { message: err.message } : {}),
      ...(err.errors ? { errors: err.errors } : {}),
    });

    return;
  }

  // everything else is ours and unexpected: the client gets the generic message rather than
  // `err.message`, so a failing query never answers the browser in postgres's own wording
  const status = asStatus((err as { status?: unknown }).status)
    ?? asStatus((err as { statusCode?: unknown }).statusCode)
    ?? 500;

  log.error('request failed', { ...where, status, ...errorFields(err) });

  // the id is in this body, in the X-Request-Id header and in the log line above, so a report of
  // "it broke" can be found
  res.status(status).json({
    message: STATUS_CODES[status] ?? 'Internal Server Error',
    requestId,
  });
};

const setupErrors = (app: Application) => {
  app.use(handleError);
};

export default setupErrors;
