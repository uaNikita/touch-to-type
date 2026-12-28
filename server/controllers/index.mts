import express from 'express';

import { notFound } from '../errors.mts';
import apiRouter from './api/index.mts';

const router = express.Router();

router.use('/api', apiRouter);

// an unmatched /api path has to answer json right here: what follows this router is the
// react-router request handler, which would render the 404 *page* for an api call
router.use('/api', notFound);

export default router;
