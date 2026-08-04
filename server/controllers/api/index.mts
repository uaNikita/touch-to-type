// the whole of our api, and every route in it sits behind authenticate.mts.
//
// /api/auth is better-auth's and is not mounted here — it goes on in server/index.mts, ahead
// of express.json(), which is a constraint this router does not share.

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
