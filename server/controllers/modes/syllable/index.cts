const express = require('express');
const passport = require('passport');

const controller = require('./controller.cts');

const router = express.Router();
const authenticate = passport.authenticate('jwt', { session: false });

router.patch('/', authenticate, controller.options);

module.exports = router;
