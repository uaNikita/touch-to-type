const express = require('express');
const passport = require('passport');

const controller = require('./controller.cts');

const router = express.Router();
const authenticate = passport.authenticate('jwt', { session: false });

router.post('/signup', controller.signUp);
router.post('/verify-email', controller.verifyEmail);
router.post('/restore-access', controller.restoreAccess);
router.post('/verify-token', controller.verifyToken);
// session: false is an option of authenticate, not of the strategy. passport 0.6
// stopped silently no-oping req.logIn without a session store and throws instead,
// so leaving it off here answered every login with "Login sessions require session
// support" — the app is stateless jwt and never wanted a session
router.post('/login', passport.authenticate('local', { session: false }), controller.login);
router.post('/logout', authenticate, controller.logout);
router.post('/tokens', controller.getTokens);

module.exports = router;
