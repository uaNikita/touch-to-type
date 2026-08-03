// the statistic page's data. GET answers the two row sets it draws, already summed and already
// filtered; POST saves the session being typed.
//
// the filter moved here from the browser deliberately. it could only live there because /user
// handed over the entire history with every keystroke, which is the thing being fixed — so a
// filter change is a request now.

import express from 'express';
import { status as httpStatus } from 'http-status';

import {
  getCharacterRows, getSessionRows, saveTypingSession,
} from '../../queries/statistic.mts';
import APIError from '../../utils/APIError.mts';
import authenticate from './authenticate.mts';

import type { StatisticFilter } from '../../queries/statistic.mts';
import type { SessionHandler } from '../../types.mts';
import type { UserMode } from '../../../constants/defaultState.ts';

const MODES: readonly UserMode[] = ['syllable', 'text', 'game'];

// accepts an iso string or epoch milliseconds, and ignores anything that is neither rather
// than filtering on an Invalid Date — which compares false against everything and would
// silently answer an empty chart
const dateFrom = (raw: unknown) => {
  if (typeof raw !== 'string' && typeof raw !== 'number') {
    return undefined;
  }

  const date = new Date(typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : raw);

  return Number.isNaN(date.getTime()) ? undefined : date;
};

const filterFrom = (query: Record<string, unknown>): StatisticFilter => ({
  mode: MODES.find(mode => mode === query.mode),
  keyboard: typeof query.keyboard === 'string' ? query.keyboard : undefined,
  from: dateFrom(query.from),
  to: dateFrom(query.to),
});

const get: SessionHandler = (req, res, next) => {
  const userId = req.authUser!.id;
  const filter = filterFrom(req.query as Record<string, unknown>);

  Promise.all([getSessionRows(userId, filter), getCharacterRows(userId, filter)])
    .then(([sessions, characters]) => res.json({ sessions, characters }))
    .catch(next);
};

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

router.get('/', authenticate, get);
router.post('/', authenticate, save);

export default router;
