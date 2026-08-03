const express = require('express');

const router = express.Router();

router.use('/auth', require('./auth/index.cts'));
router.use('/user', require('./user/index.cts'));
router.use('/text', require('./modes/text/index.cts'));
router.use('/syllable', require('./modes/syllable/index.cts'));

require('./modes/race/index.cts');

module.exports = router;
