// the statistic page's data. only POST is left: it saves the session being typed.
//
// GET used to answer the two row sets the page draws, already summed and already filtered — and
// the filter had moved here from the browser because /user handed over the entire history with
// every keystroke. the page's loader reads those rows out of queries/statistic.mts directly now,
// which is the same database round trip without the http one around it.

import express from 'express';
import { status as httpStatus } from 'http-status';

import * as _ from 'lodash-es';

import { saveTypingSession } from '../../queries/statistic.mts';
import { textExists } from '../../queries/texts.mts';
import APIError from '../../utils/APIError.mts';
import authenticate from './authenticate.mts';
import rateLimit from './rateLimit.mts';

import { isKeyboardName } from '../../../constants/languages/types.ts';

import type { SessionHandler } from '../../types.mts';
import type { UserMode } from '../../../constants/defaultState.ts';

const MODES: readonly UserMode[] = ['learn', 'practice', 'race'];

// null and absent both mean "typed on no catalogue text"; anything else has to be a row id, because
// it lands on a foreign key and a bad one would surface as a 500 rather than a bad request
const textIdIsValid = (textId: unknown) => (
  textId === undefined || textId === null || Number.isInteger(textId)
);

// how many characters one run may report on. a session is a lesson or a passage — a hundred
// characters or two — so a few hundred distinct ones is already far more than any keyboard has
// keys. it is a ceiling on what one request can write rather than a rule about typing: the rows
// go in unbounded otherwise, and `presses.character` is a `text` column with no length of its
// own, so a client with a session could put anything at all in it as often as it liked
const MAX_ROWS = 500;

// one character, and the counts that go with it. a press records the side it landed on, so the
// other is absent rather than zero — which is why neither is required and both are checked when
// they are there. `[...character].length` rather than `.length`, so an emoji is one character
// and a hundred-character string is not one press
const isPress = (entry: unknown) => {
  const { character, hits, typos, totalMs } = (entry ?? {}) as Record<string, unknown>;

  const count = (value: unknown) => (
    value === undefined || (Number.isInteger(value) && (value as number) >= 0)
  );

  return typeof character === 'string'
    && [...character].length === 1
    && count(hits)
    && count(typos)
    && count(totalMs);
};

// what arrived instead of what was asked for. both are characters and the count is a real one
const isConfusion = (entry: unknown) => {
  const { expected, actual, count } = (entry ?? {}) as Record<string, unknown>;

  return typeof expected === 'string'
    && [...expected].length === 1
    && typeof actual === 'string'
    && [...actual].length === 1
    && Number.isInteger(count)
    && (count as number) > 0;
};

// and each row once: both inserts upsert on (session, character), and postgres refuses one
// statement that touches the same row twice — a 500 for what is only a bad request
const rows = (
  value: unknown,
  ok: (entry: unknown) => boolean,
  key: (entry: Record<string, string>) => string,
) => (
  Array.isArray(value)
  && value.length <= MAX_ROWS
  && value.every(ok)
  && _.uniqBy(value, key).length === value.length
);

const save: SessionHandler = async (req, res, next) => {
  const {
    mode, keyboard, start, end, presses, confusions, textId,
  } = req.body ?? {};

  // the old route was `strict: false` all the way down and stored whatever arrived — and until
  // recently so was this one below the top level: the two arrays were checked for being arrays
  // and their contents went to postgres unread. /api/learn next door has always checked each
  // entry it is handed, and this is the endpoint that writes the most rows of the two
  if (
    !MODES.includes(mode)
    // the statistic filter offers the layouts that exist, so a session under any other name
    // is one nobody could ever pick out again
    || !isKeyboardName(keyboard)
    || !Number.isFinite(start)
    || !Number.isFinite(end)
    // a run cannot have ended before it began, and /statistic's duration chart subtracts the
    // two — a negative bar is not something to store and puzzle over later
    || end < start
    || !rows(presses, isPress, press => press.character)
    || !rows(confusions, isConfusion, ({ expected, actual }) => `${expected}\u0000${actual}`)
    || !textIdIsValid(textId)
  ) {
    next(new APIError({
      message: 'A session needs a mode, a keyboard, a start, an end, its presses and its '
        + 'confusions',
      status: httpStatus.BAD_REQUEST,
    }));

    return;
  }

  try {
    if (textId != null && !await textExists(textId)) {
      next(new APIError({
        message: 'There is no text with that id',
        status: httpStatus.BAD_REQUEST,
      }));

      return;
    }

    await saveTypingSession(req.authUser!.id, {
      mode, keyboard, start, end, presses, confusions, textId: textId ?? null,
    });

    res.json(httpStatus[200]);
  }
  catch (error) {
    next(error);
  }
};

const router = express.Router();

router.post('/', authenticate, rateLimit, save);

export default router;
