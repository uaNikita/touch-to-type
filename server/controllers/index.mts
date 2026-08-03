import express from 'express';

import apiRouter from './api/index.mts';

// sockets rather than routes, so it mounts itself on import and exports nothing
import './modes/race/index.mts';

const router = express.Router();

// everything behind a better-auth session. /api/auth is mounted separately, in index.mts,
// because better-auth's handler has to sit ahead of express.json()
router.use('/api', apiRouter);

export default router;
