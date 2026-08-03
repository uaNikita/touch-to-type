const express = require('express');
const passport = require('passport');

const controller = require('./controller.cts');

const router = express.Router();
const authenticate = passport.authenticate('jwt', { session: false });

router.post('/', authenticate, controller.add);
router.patch('/:id', authenticate, controller.update);
router.delete('/:id', authenticate, controller.del);

module.exports = router;
