// the text mode's crud. the four PATCH actions are the ones the old controller had, and they
// keep their names because the client sends them: select, refresh, change-text, type.
//
// two differences from that controller. POST answers with the created row rather than a bare
// 200, because the column assigns the id now instead of the client picking it. and every action
// answers 404 when the id is not the caller's — the queries scope by owner, so a miss and
// someone else's text are the same thing from here, which is what you want it to be.

import express from 'express';
import { status as httpStatus } from 'http-status';

import {
  addText, changeText, deleteText, refreshText, selectText, typeText,
} from '../../queries/texts.mts';
import APIError from '../../utils/APIError.mts';
import authenticate from './authenticate.mts';

import type { SessionHandler } from '../../types.mts';

const notFound = () => new APIError({
  message: httpStatus['404'],
  status: httpStatus.NOT_FOUND,
});

// the old route was ':id' with no constraint and parseInt on whatever arrived, so /text/abc
// reached the handler and compared NaN
// express 5 types a param as string | string[], and Number(['5']) is 5 — so the type is checked
// rather than coerced, and a repeated ?id= answers 404 like any other miss
const idFrom = (raw: unknown) => {
  if (typeof raw !== 'string') {
    return null;
  }

  const id = Number(raw);

  return Number.isInteger(id) ? id : null;
};

const add: SessionHandler = (req, res, next) => {
  const { text, select } = req.body ?? {};

  if (typeof text !== 'string') {
    next(new APIError({ errors: { text: 'A text is required' }, status: httpStatus.BAD_REQUEST }));

    return;
  }

  addText(req.authUser!.id, text, Boolean(select))
    .then(row => res.status(httpStatus.CREATED).json(row))
    .catch(next);
};

const update: SessionHandler = (req, res, next) => {
  const id = idFrom(req.params.id);
  const { action, text, typed, select } = req.body ?? {};

  if (id === null) {
    next(notFound());

    return;
  }

  const userId = req.authUser!.id;

  const run = () => {
    switch (action) {
      case 'select':
        return selectText(userId, id);

      case 'refresh':
        return refreshText(userId, id);

      case 'change-text':
        return typeof text === 'string'
          ? changeText(userId, id, text, Boolean(select))
          : Promise.reject(new APIError({
            errors: { text: 'A text is required' },
            status: httpStatus.BAD_REQUEST,
          }));

      case 'type':
        return Number.isInteger(typed) && typed >= 0
          ? typeText(userId, id, typed)
          : Promise.reject(new APIError({
            errors: { typed: 'A caret position is required' },
            status: httpStatus.BAD_REQUEST,
          }));

      // the old controller's `default:` fell through and saved the document unchanged, so an
      // unknown action answered 200 and did nothing
      default:
        return Promise.reject(new APIError({
          errors: { action: `Unknown action: ${String(action)}` },
          status: httpStatus.BAD_REQUEST,
        }));
    }
  };

  run()
    .then(done => (done ? res.json(httpStatus[200]) : next(notFound())))
    .catch(next);
};

const del: SessionHandler = (req, res, next) => {
  const id = idFrom(req.params.id);

  if (id === null) {
    next(notFound());

    return;
  }

  deleteText(req.authUser!.id, id)
    .then(done => (done ? res.json(httpStatus[200]) : next(notFound())))
    .catch(next);
};

const router = express.Router();

router.post('/', authenticate, add);
router.patch('/:id', authenticate, update);
router.delete('/:id', authenticate, del);

export default router;
