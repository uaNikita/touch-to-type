// what a finished lesson is worth. the client sends only what it counted — one entry per
// letter, how many times it was asked for, how many of those were missed, and how long the
// timed ones took — and the server answers with the progress that produced, which is what the
// page then shows.
//
// it deliberately does not accept a mastery score or a level. those are conclusions, and the
// whole reason progression lives on this side is that a conclusion the client draws is a
// conclusion the client can invent. the one other thing it does is start a course over, which
// asks for no number at all.
//
// there is no GET: the progress rides down with the hydration payload, the same way settings
// do, so a page render never makes a request for it.

import express from 'express';

import { resetLearnCourse, saveLearnLesson } from '../../queries/learn.mts';
import APIError from '../../utils/APIError.mts';
import authenticate from './authenticate.mts';
import rateLimit from './rateLimit.mts';

import type { SessionHandler } from '../../types.mts';
import { COURSES, REACH_CEILING_MS } from '../../../constants/learn.ts';
import type { LetterTally } from '../../../constants/learn.ts';
import { LANGUAGE_NAMES } from '../../../constants/languages/types.ts';
import type { LanguageName } from '../../../constants/languages/types.ts';

// a unit the course teaches, asked for at least once, missed no more often than that, timed no
// more often than it landed, and each timing no longer than the browser will count one. a body
// that fails any of it is a bad request rather than something to store and puzzle over later — an
// unbounded time sank its letter for dozens of lessons, or overflowed the column and answered 500.
// the timings may be absent, which a drill sends — and so does a tab opened before they existed
const isTally = (language: LanguageName) => (entry: unknown): entry is LetterTally => {
  const {
    character, typed, mistakes, timed = 0, totalMs = 0,
  } = (entry ?? {}) as Partial<LetterTally>;

  return typeof character === 'string'
    && COURSES[language].order.includes(character)
    && Number.isInteger(typed)
    && Number.isInteger(mistakes)
    && typed! > 0
    && mistakes! >= 0
    && mistakes! <= typed!
    && Number.isInteger(timed)
    && timed >= 0
    && timed <= typed! - mistakes!
    && Number.isFinite(totalMs)
    && totalMs >= 0
    && totalMs <= timed * REACH_CEILING_MS;
};

// a tab opened before there was a course per language sends no language, and the only course
// there was then is english's. one opened before the exam says nothing about it.
//
// `exam` says which lesson this was and never that it was passed: that is worked out here
const save: SessionHandler = (req, res, next) => {
  const { language = 'english', letters, exam = false } = req.body ?? {};

  if (!LANGUAGE_NAMES.includes(language)
    || typeof exam !== 'boolean'
    || !Array.isArray(letters)
    || !letters.every(isTally(language))) {
    next(new APIError({
      message: 'A lesson is a language and a list of its letters, each with how often it was '
        + 'asked for, how often it was missed, and how long the timed ones took',
      status: 400,
    }));

    return;
  }

  saveLearnLesson(req.authUser!.id, language, letters, exam)
    .then(progress => res.json(progress))
    .catch(next);
};

// one course back to its start, which the visitor asks for on /settings/courses. it takes nothing
// but the language, since there is nothing about the result to choose
const reset: SessionHandler = (req, res, next) => {
  const { language } = req.params;

  if (!LANGUAGE_NAMES.includes(language as LanguageName)) {
    next(new APIError({ message: 'There is no course in that language', status: 404 }));

    return;
  }

  resetLearnCourse(req.authUser!.id, language as LanguageName)
    .then(progress => res.json(progress))
    .catch(next);
};

const router = express.Router();

router.post('/', authenticate, rateLimit, save);
router.delete('/:language', authenticate, rateLimit, reset);

export default router;
