import express from 'express';
import passport from 'passport';

import {
  getTokens,
  login,
  logout,
  restoreAccess,
  signUp,
  verifyEmail,
  verifyToken,
} from './controller.mts';

const router = express.Router();
const authenticate = passport.authenticate('jwt', { session: false });

router.post('/signup', signUp);
router.post('/verify-email', verifyEmail);
router.post('/restore-access', restoreAccess);
router.post('/verify-token', verifyToken);
// session: false is an option of authenticate, not of the strategy. passport 0.6
// stopped silently no-oping req.logIn without a session store and throws instead,
// so leaving it off here answered every login with "Login sessions require session
// support" — the app is stateless jwt and never wanted a session
router.post('/login', passport.authenticate('local', { session: false }), login);
router.post('/logout', authenticate, logout);
router.post('/tokens', getTokens);

export default router;
