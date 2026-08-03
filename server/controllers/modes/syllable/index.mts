import express from 'express';
import passport from 'passport';

import { options } from './controller.mts';

const router = express.Router();
const authenticate = passport.authenticate('jwt', { session: false });

router.patch('/', authenticate, options);

export default router;
