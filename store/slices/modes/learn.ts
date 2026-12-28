// the learn mode: the alphabet a letter at a time, drilled where the visitor is weakest.
//
// this replaces the syllable slice, and almost everything that was in it went rather than
// moved. the two sub-modes, their options, the two `example` lessons kept side by side, the
// PATCH that saved a slider position — none of it survives a mode with nothing to configure.
// what a lesson contains follows from the level and the scores, and both of those are earned.
//
// the progress here is a copy. the server owns it: it recomputes the scores from the tally the
// end of a lesson sends and answers with what it stored, and that answer replaces what this
// worked out optimistically. both sides run constants/learn.ts, so they agree by construction
// rather than by luck — and an anonymous visitor, who has no server to ask, gets the same
// arithmetic against their cookie.

import * as _ from 'lodash-es';
import type { StoreApi } from 'zustand/vanilla';

import { anonymousState, generateLearnLesson } from 'utils';
import { FIRST_CHARS, LINE_CHARS, linesFor } from 'utils/generateLearnLesson';
import { defaults } from 'constants/defaultState';
import type { LearnState } from 'constants/defaultState';
import {
  CAPITALS, REACH_CEILING_MS, applyLesson, examResult, isExamDue, lettersForLevel, takesShift,
  unitsOf,
} from 'constants/learn';
import type { LearnProgress, LetterTally, ProgressByLanguage } from 'constants/learn';
import { LESSON_KINDS, OPENING_KIND, lessonNote, pickLessonKind } from 'constants/lessonKinds';
import type { AnnouncedKind, LessonKind } from 'constants/lessonKinds';
import { metricsOf, scoreOf, withRun } from 'constants/metrics';
import type { Run, RunMetrics } from 'constants/metrics';
import type { KeyboardName, LanguageName } from 'constants/languages/types';
import { keyboards, languageOf } from 'constants/languages';

import { sliceWriter } from '../../actions';
import type { Slice, Store } from '../../types';
import { MAX_PRESS_MS } from 'store/slices/main';

// cloned so that live state and constants/defaultState never share a nested object
const initialState = (): LearnState => _.cloneDeep(defaults.learn);

// a lesson as it is dealt: what kind it is, what the page says as it opens, and the text
export interface Lesson {
  kind: LessonKind;
  // which kind's message the page says as the lesson opens: the words are constants/i18n's
  note: AnnouncedKind | null;
  text: string;
}

// what the level and the scores spell on the layout currently chosen. a derivation rather
// than an action: it reads state and writes none, so it has no business in the action bag —
// `startNewLesson` is what puts the answer in the store.
//
// the kind is drawn here, unless letters have just opened: then it is the opening kind, built
// around them. nor is it drawn once the course's exam is due, which is then the lesson. a kind
// with nothing to draw on is dealt as words instead.
//
// the keyboard's language rather than its name, the same way practice asks for a text:
// russian's two layouts type the same russian, and take the same course
export const lessonFor = (
  keyboard: KeyboardName,
  { progress, lesson }: LearnState,
  opened: string[] = [],
): Lesson => {
  const layout = _.find(keyboards, { name: keyboard });

  if (!layout) {
    return { kind: 'words', note: null, text: '' };
  }

  const { language } = layout;
  const { level, letters } = progress[language];

  const options = {
    language,
    keys: layout.keys,
    letters: lettersForLevel(level, language),
    mastery: letters,
    opened,
    previous: lesson.typed + lesson.rest,
    maxChars: LINE_CHARS * linesFor(level, language),
  };

  const due = isExamDue(progress[language], language);
  const drawn = due ? 'exam' : pickLessonKind(options.letters);
  const kind = opened.length ? OPENING_KIND : drawn;
  const text = generateLearnLesson({ ...options, kind });

  if (!text && kind !== 'words') {
    return { kind: 'words', note: null, text: generateLearnLesson(options) };
  }

  return { kind, note: lessonNote(kind, opened), text };
};

// what a lesson is reported as. its score counts two lines' worth of words at most, so a lesson
// grown longer later on is worth no more than the first ones were for the same typing, and the
// score and its arrow compare from level one to the last. speed and accuracy are rates already
export const lessonMetrics = (run: Run): RunMetrics => {
  const metrics = metricsOf(run);
  const words = Math.min(metrics.words, FIRST_CHARS / 5);

  return { ...metrics, words, score: scoreOf(words, metrics.wpm, metrics.accuracy) };
};

// about how many letters a lesson holds. the rest of its characters are the spaces between
// words, and shorter words mean more of them, so this is a guess rather than a count — and the
// first lessons' guess, so a visitor whose lessons have grown longer is taken to be further on
export const LESSON_LETTERS = FIRST_CHARS * 0.8;

// where the learn mode's tips have got to. until a lesson is finished this sitting, the letters
// landed so far stand in for a count: divided by what a lesson holds, that is roughly how many
// lessons there have been. so a first visit opens on the first tip, and a returning one picks up
// about where it left off, now and then one either side. misses are left out because the line
// waits for every letter, so a lesson lands the same letters whatever it cost. after that it
// moves one per lesson, so no tip comes round again until every other one has.
//
// a stored count would be exact, and would cost a column and a line on /privacy; one either side
// was not worth that. an anonymous visitor's count is in the cookie all the same, because their
// letters are not (utils/anonymousState.ts): the render would have opened every sitting on the
// first tip, and the browser then moved it a moment later. every course counts, since the advice
// is about typing rather than about a language
export const tipFor = ({ tip, progress }: LearnState): number => tip ?? Math.floor(
  _.sumBy(
    Object.values(progress).flatMap(({ letters }) => letters),
    ({ typed, mistakes }) => typed - mistakes,
  ) / LESSON_LETTERS,
);

// whether no lesson has been finished yet, in any course. the scores alone cannot say: a signed-in
// visitor who starts their one course over has none left, and an anonymous one's are not in the
// store until the page has hydrated. the history answers for the first and the count for the second
export const isNewcomer = ({ tip, history, progress }: LearnState) => tip === null
  && !history.length
  && Object.values(progress).every(({ letters }) => !letters.length);

// how long this keystroke took to reach its letter, or null when it cannot speak for that. only a
// letter landed at the first try, after another letter of the same word, with no pause between,
// times the reach alone: a word's first letter times reading the word as well (what Logan & Crump
// call the outer loop, as against the keystrokes inside it), a retry times the recovery from a
// miss, and a drill is left out because it flatters speed, which is also why it stays out of the
// arrow (constants/lessonKinds.ts).
//
// nor is a character typed with Shift held, a capital or a question mark: that takes both hands
// and longer, and the target is set for a finger alone
const reachTime = (
  { kind, typed, missed }: LearnState['lesson'],
  hit: boolean,
  shifted: boolean,
  gap: number | null,
): number | null => {
  const clean = hit && !missed && !shifted && gap !== null && gap <= MAX_PRESS_MS;
  const inWord = typed !== '' && !typed.endsWith(' ');

  // a pause short of the ceiling above is still a reach, and a slow one — but it counts for no
  // more than REACH_CEILING_MS, or one moment of thought would sink the letter it landed on
  return clean && inWord && LESSON_KINDS[kind].recorded ? Math.min(gap, REACH_CEILING_MS) : null;
};

// whether `actual` lands one unit of what `expected` asks for. a capital asks for two, and each is
// scored on its own: the right key without Shift is the letter hit and Shift missed, and Shift
// with the wrong key the other way round — which `withShift` says, since ! held with Shift has no
// case to tell it by
const lands = (unit: string, expected: string, actual: string, withShift: boolean) => {
  if (unit === CAPITALS) {
    return withShift;
  }

  return unit === expected ? actual === expected : actual.toLowerCase() === unit;
};

const addToTally = (
  tally: LetterTally[],
  character: string,
  hit: boolean,
  reach: number | null,
): LetterTally[] => {
  const index = tally.findIndex(entry => entry.character === character);

  const scored = {
    typed: 1,
    mistakes: hit ? 0 : 1,
    timed: reach === null ? 0 : 1,
    totalMs: reach ?? 0,
  };

  if (index === -1) {
    return [...tally, { character, ...scored }];
  }

  return tally.map((entry, i) => (i === index
    ? {
      ...entry,
      typed: entry.typed + scored.typed,
      mistakes: entry.mistakes + scored.mistakes,
      timed: (entry.timed ?? 0) + scored.timed,
      totalMs: (entry.totalMs ?? 0) + scored.totalMs,
    }
    : entry));
};

// no settings and no options: what a lesson contains follows from the level and the scores,
// both of which are earned rather than chosen. that is the mode — there is nothing to configure
export interface LearnActions {
  clearState: () => void;
  // there is no setLearnState: nothing merges a partial into this slice. the level and the
  // scores arrive whole, from the server or the cookie, and a deep merge over an array of
  // letters is exactly what mergeState's array rule exists to prevent
  //
  // every course's progress, as the hydration payload carries it
  setProgress: (progress: ProgressByLanguage) => void;
  // one course's: what the server has just recomputed, replacing the browser's optimistic copy
  setCourseProgress: (language: LanguageName, progress: LearnProgress) => void;
  // a signed-in visitor's last lessons, from typing_sessions, which the arrow is read from
  setHistory: (runs: Run[]) => void;
  setCurrentLesson: (lesson: Lesson) => void;
  // puts the exam's result away, once its card has been read
  dismissExam: () => void;
  // pushes this lesson's clock forward past time the surface was not listening
  discountRun: (ms: number) => void;
  // the surface was away for `ms`. the session's clock is the core's and this lesson's is
  // ours, so this moves one and asks for the other — which is the whole of why the core no
  // longer reaches into the modes to do it. `useTypingLoop` is handed this one
  discountAway: (ms: number) => void;
  typeOnLesson: () => void;
  updateCharToType: () => void;
  typeCharacter: (character: string) => void;
  // folds the finished lesson's tally into the scores, persists it, and starts the next one
  processFinishLesson: (tally: LetterTally[]) => Promise<unknown>;
  // starts one course over, at the visitor's asking, and answers whether it was
  processResetCourse: (language: LanguageName) => Promise<boolean>;
  // builds one from the letters the level has unlocked, weighted by where the visitor is weak,
  // and makes it the lesson in hand. also how a layout change replaces a lesson spelled in the
  // language that is no longer being typed
  startNewLesson: () => void;
  // puts a half-typed lesson back to its first character, for a visitor leaving the page: the
  // surface that knew how long they were away goes with it, so the clock would charge them for it
  startLessonOver: () => void;
}

export default (): Slice<'learn'> => ({ learn: initialState() });

// the mode's own actions, built over the store rather than kept in it. everything reached
// through `core()` belongs to the core — the keypad, the session tally, the saved session, the
// persistence fork — and the arrow only ever points that way: nothing in `main`, `user` or
// `fetch` knows this module exists. the mode's own actions call each other directly, where in
// a slice a sibling had to be fetched back out of `get()`
export const createLearnActions = (store: StoreApi<Store>): LearnActions => {
  const core = store.getState;

  const { patch, reset } = sliceWriter(store, 'learn');

  const setProgress: LearnActions['setProgress'] = progress => patch({ progress });

  const setCourseProgress: LearnActions['setCourseProgress'] = (
    language,
    { level, letters, finished },
  ) => patch(learn => ({
    progress: { ...learn.progress, [language]: { level, letters, finished } },
  }));

  const setHistory: LearnActions['setHistory'] = runs => patch({
    history: runs.map(lessonMetrics),
  });

  // a new lesson zeroes what the last one counted, but not `history` or `offRecord`: those are
  // the reading the visitor is looking at while typing this one
  const setCurrentLesson: LearnActions['setCurrentLesson'] = ({ kind, note, text }) => patch({
    lesson: {
      kind, note, typed: '', rest: text, missed: false,
    },
    tally: [],
    run: { startedAt: null, typed: 0, mistakes: 0 },
  });

  const dealLesson = (opened: string[] = []) => setCurrentLesson(
    lessonFor(core().user.keyboard, core().learn, opened),
  );

  const startNewLesson = () => dealLesson();

  const startLessonOver = () => {
    const { lesson: { kind, note, typed, rest }, run } = core().learn;

    if (run.startedAt !== null) {
      setCurrentLesson({ kind, note, text: typed + rest });
    }
  };

  const dismissExam = () => patch({ exam: null });

  // a lesson nobody has started typing has no clock to move
  const discountRun = (ms: number) => patch(
    learn => (learn.run.startedAt === null ? {} : {
      run: { ...learn.run, startedAt: learn.run.startedAt + ms },
    }),
  );

  const typeOnLesson = () => patch(({ lesson }) => ({
    lesson: { ...lesson, typed: lesson.typed + lesson.rest[0], rest: lesson.rest.substring(1) },
  }));

  // the whole loop's turning point: the scores move, the level may unlock, the session is
  // written, and the next lesson is built from what that leaves
  const processFinishLesson: LearnActions['processFinishLesson'] = tally => {
    const {
      progress: courses, history, run, lesson: { kind },
    } = core().learn;

    // the lesson in hand is always the active layout's: changing it deals a new one
    const language = languageOf(core().user.keyboard);
    const { level } = courses[language];

    const { recorded } = LESSON_KINDS[kind];
    const exam = kind === 'exam';

    // read before the letters move, since until now the count may be standing in for it
    const tip = tipFor(core().learn);

    // the finished lesson joins the history, which is what the tiles read out — or, for a kind
    // that is not recorded, stands beside it for the tiles to read until a recorded one lands.
    // a run nobody typed leaves both alone: nothing happened to report
    if (run.startedAt !== null && run.typed > 0) {
      const metrics = lessonMetrics({
        typed: run.typed,
        mistakes: run.mistakes,
        ms: Date.now() - run.startedAt,
      });

      patch(recorded
        ? { history: withRun(history, metrics), offRecord: null }
        : { offRecord: { kind, run: metrics } });
    }

    // applied here as well as on the server so the bar moves with the keystroke that finished
    // the lesson. the server's answer replaces this a moment later, and for a visitor without
    // an account it is the only place the arithmetic happens at all
    const progress = applyLesson(courses[language], tally, language, exam);

    setCourseProgress(language, progress);

    patch({ tip: tip + 1, exam: exam ? examResult(tally) : null });

    if (recorded) {
      core().processAddStatistic({ mode: 'learn' });
    }

    // and the statistic starts again, so the next lesson is its own row — which is what makes a
    // row mean the same thing here as in practice, where one is a passage. a lesson that was not
    // written is zeroed all the same, or its keystrokes would ride into the next one's row.
    //
    // **anything keyed on `sessionStatistic.start` has to reckon with it moving.** leaving this
    // out on the grounds that a sitting is one session the upsert keeps up to date holds only
    // while that clock stands still, and it does not: `discountAwayTime` pushes it forward past
    // any pause over five seconds, and a pause between two lessons is exactly one. the upsert's
    // key `(user_id, started_at)` moves with it, so the second lesson inserts a second row —
    // carrying the whole sitting's presses over again, since nothing was zeroed
    core().clearSessionStatistic();

    const saved = core().processAction(
      () => anonymousState.path('learn', _.pick(core().learn, ['progress', 'tip'])),
      () => core().fetchJSON('/api/learn', { body: { language, letters: tally, exam } })
        .then(response => {
          // ok says the status was a 2xx, not that a body came back in the shape this reads.
          // the optimistic apply above already stands, so an answer that is not progress is
          // one to leave alone rather than to destructure
          if (response.ok && _.isArray(response.data?.letters)) {
            setCourseProgress(language, response.data);
          }

          return response;
        }),
    );

    // the next lesson is built from the progress in hand rather than from what the server is
    // about to confirm: waiting on a request would leave the visitor with nothing to type,
    // and the two answers differ only if something else wrote in between. letters this lesson
    // opened get the next one built around them
    dealLesson(_.difference(
      lettersForLevel(progress.level, language),
      lettersForLevel(level, language),
    ));

    return saved;
  };

  // the one way a level goes down, asked for on /settings/courses. unlike a lesson it is not
  // applied ahead of the server: a lesson's arithmetic is the same on both sides, but a reset the
  // server refused would leave the page at level 1 and the account where it was, until a reload
  // put it back. an anonymous visitor's browser is the only keeping there is, so it is done there.
  //
  // the lesson in hand was built for the level that is gone, so if it is this course's it is dealt
  // again, and an exam result waiting to be read goes with it
  const processResetCourse: LearnActions['processResetCourse'] = language => {
    const start = (progress: LearnProgress) => {
      setCourseProgress(language, progress);

      if (languageOf(core().user.keyboard) === language) {
        patch({ exam: null });
        dealLesson();
      }
    };

    let reset = false;

    return core().processAction(
      () => {
        start(_.cloneDeep(defaults.learn.progress[language]));
        anonymousState.path('learn', _.pick(core().learn, ['progress', 'tip']));
        reset = true;
      },
      () => core().fetchJSON(`/api/learn/${language}`, { method: 'DELETE' })
        .then(response => {
          if (response.ok && _.isArray(response.data?.letters)) {
            start(response.data);
            reset = true;
          }
        }),
    )
      .catch(() => undefined)
      .then(() => reset);
  };

  const updateCharToType = () => {
    const { rest } = core().learn.lesson;

    core().setCharToType(rest ? rest[0] : null);
  };

  return ({
    clearState: () => reset(initialState()),

    setProgress,

    setCourseProgress,

    setHistory,

    setCurrentLesson,

    startNewLesson,

    startLessonOver,

    processResetCourse,

    dismissExam,

    discountRun,

    typeOnLesson,

    updateCharToType,

    discountAway: ms => {
      core().discountAwayTime(ms);

      discountRun(ms);
    },

    processFinishLesson,

    typeCharacter: character => {
      const { lesson, tally } = core().learn;
      const { rest } = lesson;

      const charToType = rest[0];

      // between lessons: the tally has gone to the server and the next lesson has not been
      // built yet. the keypad still answers, but there is nothing left to score
      if (!charToType) {
        core().typeChar(character);

        return;
      }

      const hit = charToType === character;

      core().typeChar(character, !hit);

      // the character the lesson asked for comes first, so a typo is charged to the key that
      // was missed rather than to whichever neighbour turned up instead.
      //
      // whatever it found was a pause rather than a keystroke has come off the session's clock
      // already; this lesson's is ours to move by the same amount
      const { lastAt } = core().main.sessionStatistic;
      const discounted = core().addTouch(charToType, character);

      // the gap the core has just measured, read off the clock it moved rather than measured
      // again: a pause past the ceiling is still in it, which is what `reachTime` checks for
      const gap = lastAt === undefined ? null : core().main.sessionStatistic.lastAt! - lastAt;

      // a space is a separator between words rather than a letter with a score, so it is typed
      // and counted in the session statistic but never carries mastery of its own
      const { keys } = core().main;
      const shifted = takesShift(keys, charToType);
      const withShift = takesShift(keys, character);

      const next = charToType === ' '
        ? tally
        : unitsOf(charToType).reduce((sum, unit) => {
          const landed = lands(unit, charToType, character, withShift);

          return addToTally(sum, unit, landed, reachTime(lesson, landed, shifted, gap));
        }, tally);

      // the metrics count every keystroke, spaces included, and the clock starts on the first
      // one of *this lesson* — the session's own clock spans the whole sitting.
      //
      // a lesson that starts on this very keystroke has no pause behind it to discount, which is
      // why the two branches are not one expression
      patch(learn => ({
        tally: next,
        lesson: { ...learn.lesson, missed: !hit },
        run: {
          startedAt: learn.run.startedAt === null
            ? Date.now()
            : learn.run.startedAt + discounted,
          typed: learn.run.typed + 1,
          mistakes: learn.run.mistakes + (hit ? 0 : 1),
        },
      }));

      if (!hit) {
        return;
      }

      typeOnLesson();

      if (rest.length === 1) {
        processFinishLesson(next);
      }

      updateCharToType();
    },

  });
};
