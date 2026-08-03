// the syllable mode's options. the client sends the domain shape — mode, fingers, free — and
// the flattening to columns happens here, which is also the whitelist: `user.set({ modes:
// { syllable: body } })` in the old controller wrote whatever arrived.

import express from 'express';
import { status as httpStatus } from 'http-status';

import { updateSyllableOptions } from '../../queries/settings.mts';
import authenticate from './authenticate.mts';

import type { SessionHandler } from '../../types.mts';

const patch: SessionHandler = (req, res, next) => {
  const { mode, fingers, free } = req.body ?? {};

  updateSyllableOptions(req.authUser!.id, {
    syllableMode: mode,
    fingersMaxLettersInWord: fingers?.maxLettersInWord,
    fingersSetSize: fingers?.setSize,
    freeMaxLettersInWord: free?.maxLettersInWord,
    freeLetters: free?.letters,
  })
    .then(() => res.json(httpStatus[200]))
    .catch(next);
};

const router = express.Router();

router.patch('/', authenticate, patch);

export default router;
