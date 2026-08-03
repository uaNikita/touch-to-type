import express from 'express';

import apiRouter from './api/index.mts';
import authRouter from './auth/index.mts';
import syllableRouter from './modes/syllable/index.mts';
import textRouter from './modes/text/index.mts';
import userRouter from './user/index.mts';

// sockets rather than routes, so it mounts itself on import and exports nothing
import './modes/race/index.mts';

const router = express.Router();

// postgres, behind a better-auth session. /api/auth is mounted earlier, in index.mts, because
// better-auth has to sit ahead of express.json()
router.use('/api', apiRouter);

// mongo, behind passport. retired once the browser no longer calls them
router.use('/auth', authRouter);
router.use('/user', userRouter);
router.use('/text', textRouter);
router.use('/syllable', syllableRouter);

export default router;
