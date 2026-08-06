// the whole of our api, and every route in it sits behind authenticate.mts.
//
// /api/auth is better-auth's and is not mounted here — it goes on in server/index.mts, ahead
// of express.json(), which is a constraint this router does not share.

import express from 'express';

import learnRouter from './learn.mts';
import statisticRouter from './statistic.mts';
import userRouter from './user.mts';

const router = express.Router();

// there is no /text router any more. it was the text mode's crud, and the mode has none: the
// catalogue is read by the route loaders through queries/texts.mts, the way the statistic page
// reads its rows
// /syllable is gone with the mode it configured — it was two sliders and a letter set, and
// the learn mode has nothing to configure. /learn is not its replacement: it takes what a
// lesson scored, not what a visitor chose
router.use('/user', userRouter);
router.use('/learn', learnRouter);
router.use('/statistic', statisticRouter);

export default router;
