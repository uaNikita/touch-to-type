// the statistic page's data. only POST is left: it saves the session being typed.
//
// GET used to answer the two row sets the page draws, already summed and already filtered — and
// the filter had moved here from the browser because /user handed over the entire history with
// every keystroke. the page's loader reads those rows out of queries/statistic.mts directly now,
// which is the same database round trip without the http one around it.

import express from 'express';
import { status as httpStatus } from 'http-status';

import { saveTypingSession } from '../../queries/statistic.mts';
import APIError from '../../utils/APIError.mts';
import authenticate from './authenticate.mts';

import type { SessionHandler } from '../../types.mts';
import type { UserMode } from '../../../constants/defaultState.ts';

const MODES: readonly UserMode[] = ['syllable', 'text', 'game'];

const save: SessionHandler = (req, res, next) => {
  const {
    mode, keyboard, start, end, presses,
  } = req.body ?? {};

  // the old route was `strict: false` all the way down and stored whatever arrived
  if (
    !MODES.includes(mode)
    || typeof keyboard !== 'string'
    || !Number.isFinite(start)
    || !Number.isFinite(end)
    || !Array.isArray(presses)
  ) {
    next(new APIError({
      message: 'A session needs a mode, a keyboard, a start, an end and its presses',
      status: httpStatus.BAD_REQUEST,
    }));

    return;
  }

  saveTypingSession(req.authUser!.id, {
    mode, keyboard, start, end, presses,
  })
    .then(() => res.json(httpStatus[200]))
    .catch(next);
};

const router = express.Router();

router.post('/', authenticate, save);

export default router;
