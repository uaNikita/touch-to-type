// the whole of our api, and every route in it sits behind authenticate.mts.
//
// /api/auth is better-auth's and is not mounted here — it goes on in server/index.mts, ahead
// of express.json(), which is a constraint this router does not share.

import express from 'express';

import statisticRouter from './statistic.mts';
import syllableRouter from './syllable.mts';
import userRouter from './user.mts';

const router = express.Router();

// there is no /text router any more. it was the text mode's crud, and the mode has none: the
// catalogue is read by the route loaders through queries/texts.mts, the way the statistic page
// reads its rows
router.use('/user', userRouter);
router.use('/syllable', syllableRouter);
router.use('/statistic', statisticRouter);

export default router;
