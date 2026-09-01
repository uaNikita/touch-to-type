// what a finished lesson is worth. the client sends only what it counted — one entry per
// letter, how many times it was asked for and how many of those were missed — and the server
// answers with the progress that produced, which is what the page then shows.
//
// it deliberately does not accept a mastery score or a level. those are conclusions, and the
// whole reason progression lives on this side is that a conclusion the client draws is a
// conclusion the client can invent.
//
// there is no GET: the progress rides down with the hydration payload, the same way settings
// do, so a page render never makes a request for it.

import express from 'express';
import { status as httpStatus } from 'http-status';

import { saveLearnLesson } from '../../queries/learn.mts';
import APIError from '../../utils/APIError.mts';
import authenticate from './authenticate.mts';
import rateLimit from './rateLimit.mts';

import type { SessionHandler } from '../../types.mts';
import type { LetterTally } from '../../../constants/learn.ts';

// a single character, asked for at least once, and missed no more often than that. a body that
// fails any of it is a bad request rather than something to store and puzzle over later
const isTally = (entry: unknown): entry is LetterTally => {
  const { character, typed, mistakes } = (entry ?? {}) as Partial<LetterTally>;

  return typeof character === 'string'
    && [...character].length === 1
    && Number.isInteger(typed)
    && Number.isInteger(mistakes)
    && typed! > 0
    && mistakes! >= 0
    && mistakes! <= typed!;
};

const save: SessionHandler = (req, res, next) => {
  const { letters } = req.body ?? {};

  if (!Array.isArray(letters) || !letters.every(isTally)) {
    next(new APIError({
      message: 'A lesson is a list of letters, each with how often it was asked for and how '
        + 'often it was missed',
      status: httpStatus.BAD_REQUEST,
    }));

    return;
  }

  saveLearnLesson(req.authUser!.id, letters)
    .then(progress => res.json(progress))
    .catch(next);
};

const router = express.Router();

router.post('/', authenticate, rateLimit, save);

export default router;
