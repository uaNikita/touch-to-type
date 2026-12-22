import express from 'express';

import { notFound } from '../errors.mts';
import apiRouter from './api/index.mts';

const router = express.Router();

// everything behind a better-auth session. /api/auth is mounted separately, in app.mts,
// because better-auth's handler has to sit ahead of express.json()
router.use('/api', apiRouter);

// an unmatched /api path has to answer json right here: what follows this router is the
// react-router request handler, which would otherwise render the 404 *page* for an api call.
// the race sockets are not here: they come from index.mts, where the http server they attach
// to exists
router.use('/api', notFound);

export default router;
