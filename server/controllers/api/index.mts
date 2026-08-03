// the postgres half of the api, mounted at /api beside the mongo half at the bare paths.
//
// both are live on purpose: /api/auth already belongs to better-auth, and these four sit next
// to it so the browser can be moved over one call at a time. when it has been, the routers
// under controllers/user, controllers/modes/text and controllers/modes/syllable go, and so does
// passport with them.

import express from 'express';

import statisticRouter from './statistic.mts';
import syllableRouter from './syllable.mts';
import textsRouter from './texts.mts';
import userRouter from './user.mts';

const router = express.Router();

router.use('/user', userRouter);
router.use('/text', textsRouter);
router.use('/syllable', syllableRouter);
router.use('/statistic', statisticRouter);

export default router;
