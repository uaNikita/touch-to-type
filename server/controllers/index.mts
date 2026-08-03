import express from 'express';

import authRouter from './auth/index.mts';
import syllableRouter from './modes/syllable/index.mts';
import textRouter from './modes/text/index.mts';
import userRouter from './user/index.mts';

// sockets rather than routes, so it mounts itself on import and exports nothing
import './modes/race/index.mts';

const router = express.Router();

router.use('/auth', authRouter);
router.use('/user', userRouter);
router.use('/text', textRouter);
router.use('/syllable', syllableRouter);

export default router;
