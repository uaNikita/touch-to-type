import express from 'express';
import passport from 'passport';

import { add, del, update } from './controller.mts';

const router = express.Router();
const authenticate = passport.authenticate('jwt', { session: false });

router.post('/', authenticate, add);
router.patch('/:id', authenticate, update);
router.delete('/:id', authenticate, del);

export default router;
