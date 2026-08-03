import express from 'express';
import passport from 'passport';

import {
  changePassword,
  deleteAccount,
  getData,
  setSettings,
  statistic,
} from './controller.mts';

const router = express.Router();
const authenticate = passport.authenticate('jwt', { session: false });

router.get('/', authenticate, getData);
router.patch('/', authenticate, setSettings);
router.post('/change-password', authenticate, changePassword);
router.post('/statistic', authenticate, statistic);
router.post('/delete', authenticate, deleteAccount);

export default router;
