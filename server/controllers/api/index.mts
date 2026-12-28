// every route in here sits behind authenticate.mts. /api/auth is better-auth's, and goes on in
// server/app.mts, ahead of express.json()

import express from 'express';

import learnRouter from './learn.mts';
import statisticRouter from './statistic.mts';
import userRouter from './user.mts';

const router = express.Router();

// there is no /text router: the route loaders read the catalogue through queries/texts.mts
router.use('/user', userRouter);
router.use('/learn', learnRouter);
router.use('/statistic', statisticRouter);

export default router;
