// the learn mode: the alphabet a letter at a time, drilled where the visitor is weakest.
//
// the progress here is a copy. the server works it out again from the tally a lesson ends with, and
// its answer replaces this one. both sides run constants/learn.ts, so they agree

import * as _ from 'lodash-es';

import { anonymousState, generateLearnLesson } from 'utils';
import { runFrom } from 'utils/session';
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

import { actionsFor, sliceWriter } from '../../actions';
import { createFetchActions } from '../fetch';
import { MAX_PRESS_MS, createMainActions } from '../main';
import { createUserActions } from '../user';
import type { AppStore } from '../../types';

// cloned so that live state and constants/defaultState never share a nested object
export const initialState = (): LearnState => _.cloneDeep(defaults.learn);

export interface Lesson {
  kind: LessonKind;
  // which kind's message the page says as the lesson opens
  note: AnnouncedKind | null;
  text: string;
}

// what the level and the scores spell on this layout. it reads state and writes none, so it is not
// an action: `startNewLesson` puts the answer in the store.
//
// letters that have just opened get a lesson built around them, then an exam that is due goes
// first, and otherwise the kind is drawn. a kind with nothing to draw on is dealt as words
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

// the score counts two lines' worth of words at most, so a lesson grown longer is worth no more
// than the first ones for the same typing, and its arrow compares from level one to the last
export const lessonMetrics = (run: Run): RunMetrics => {
  const metrics = metricsOf(run);
  const words = Math.min(metrics.words, FIRST_CHARS / 5);

  return { ...metrics, words, score: scoreOf(words, metrics.wpm, metrics.accuracy) };
};

// roughly how many letters a lesson holds, the rest being spaces. it is the first lessons' figure,
// so a visitor whose lessons have grown longer is taken to be further on
export const LESSON_LETTERS = FIRST_CHARS * 0.8;

// which of the learn mode's tips is up. it moves one per lesson, and until a lesson is finished
// this sitting it is guessed from the letters landed so far: near enough, where a stored count
// would cost a column and a line on /privacy. misses are left out, since the line waits for every
// letter and a lesson lands the same ones whatever it cost.
//
// an anonymous visitor's count is in the cookie all the same: their scores are not, so the server
// would guess the first tip and the browser would move it a moment later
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

// how long this keystroke took to reach its letter, or null when it cannot say. only a letter
// landed at the first try inside a word times the reach alone: a word's first letter times reading
// the word as well (what Logan & Crump call the outer loop), a retry times the recovery from a
// miss, and a character typed with Shift takes both hands. a drill is left out: it flatters speed
const reachTime = (
  { kind, typed, missed }: LearnState['lesson'],
  hit: boolean,
  shifted: boolean,
  gap: number | null,
): number | null => {
  const clean = hit && !missed && !shifted && gap !== null && gap <= MAX_PRESS_MS;
  const inWord = typed !== '' && !typed.endsWith(' ');

  // a pause short of the ceiling is still a slow reach, but it counts for no more than
  // REACH_CEILING_MS, or one moment of thought would sink the letter it landed on
  return clean && inWord && LESSON_KINDS[kind].recorded ? Math.min(gap, REACH_CEILING_MS) : null;
};

// whether `actual` lands one unit of what `expected` asks for. a capital asks for two, the letter
// and Shift, and each is scored on its own. `withShift` says whether Shift was held, since ! has no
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

export interface LearnActions {
  clearState: () => void;
  // every course's progress, whole, as the hydration payload carries it
  setProgress: (progress: ProgressByLanguage) => void;
  // one course's, whole
  setCourseProgress: (language: LanguageName, progress: LearnProgress) => void;
  // a signed-in visitor's last lessons, which the arrow is read from
  setHistory: (runs: Run[]) => void;
  setCurrentLesson: (lesson: Lesson) => void;
  // puts the exam's result away, once its card has been read
  dismissExam: () => void;
  typeOnLesson: () => void;
  updateCharToType: () => void;
  typeCharacter: (character: string) => void;
  // folds the finished lesson's tally into the scores, persists it, and starts the next one
  processFinishLesson: (tally: LetterTally[]) => Promise<unknown>;
  // starts one course over, at the visitor's asking, and answers whether it was
  processResetCourse: (language: LanguageName) => Promise<boolean>;
  // deals the next lesson. a layout change does it too: the one in hand is in the old language
  startNewLesson: () => void;
  // puts a half-typed lesson back to its first character when the visitor leaves the page: the
  // surface that would have taken their time away off the clock goes with it
  startLessonOver: () => void;
}

// a mode may reach the core — `main`, `user`, `fetch` — and none of the three may reach a mode
export const createLearnActions = (store: AppStore): LearnActions => {
  const { getState } = store;

  const {
    addTouch, clearSessionStatistic, processAction, setCharToType, typeChar,
  } = actionsFor(store, createMainActions);

  const { fetchJSON } = actionsFor(store, createFetchActions);
  const { processAddStatistic } = actionsFor(store, createUserActions);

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

  // `history` and `offRecord` stay: they are what the visitor reads while typing this lesson.
  //
  // the run is zeroed only if the lesson in hand was begun: changing the layout in the middle of a
  // race deals a lesson too, and the race's count is not this mode's to zero
  const setCurrentLesson: LearnActions['setCurrentLesson'] = ({ kind, note, text }) => {
    if (getState().learn.tally.length) {
      clearSessionStatistic();
    }

    patch({
      lesson: {
        kind, note, typed: '', rest: text, missed: false,
      },
      tally: [],
    });
  };

  const dealLesson = (opened: string[] = []) => setCurrentLesson(
    lessonFor(getState().user.keyboard, getState().learn, opened),
  );

  const startNewLesson = () => dealLesson();

  const startLessonOver = () => {
    const { kind, note, typed, rest } = getState().learn.lesson;

    setCurrentLesson({ kind, note, text: typed + rest });
  };

  const dismissExam = () => patch({ exam: null });

  const typeOnLesson = () => patch(({ lesson }) => ({
    lesson: { ...lesson, typed: lesson.typed + lesson.rest[0], rest: lesson.rest.substring(1) },
  }));

  const processFinishLesson: LearnActions['processFinishLesson'] = tally => {
    const {
      progress: courses, history, lesson: { kind },
    } = getState().learn;

    // the lesson in hand is always the active layout's: changing it deals a new one
    const language = languageOf(getState().user.keyboard);
    const { level } = courses[language];

    const { recorded } = LESSON_KINDS[kind];
    const exam = kind === 'exam';

    // read before the letters move, since it may be a guess from them
    const tip = tipFor(getState().learn);

    // a kind off the record stands beside the history until a recorded one lands
    const run = runFrom(getState().main.sessionStatistic);

    if (run) {
      const metrics = lessonMetrics(run);

      patch(recorded
        ? { history: withRun(history, metrics), offRecord: null }
        : { offRecord: { kind, run: metrics } });
    }

    // ahead of the server's answer, so the bar moves with the keystroke that finished the lesson.
    // without an account it is the only place the arithmetic happens
    const progress = applyLesson(courses[language], tally, language, exam);

    setCourseProgress(language, progress);

    patch({ tip: tip + 1, exam: exam ? examResult(tally) : null });

    if (recorded) {
      processAddStatistic({ mode: 'learn' });
    }

    const saved = processAction(
      () => anonymousState.path('learn', _.pick(getState().learn, ['progress', 'tip'])),
      () => fetchJSON('/api/learn', { body: { language, letters: tally, exam } })
        .then(response => {
          // a 2xx does not promise the shape. an answer that is not progress is left alone, and the
          // optimistic one stands
          if (response.ok && _.isArray(response.data?.letters)) {
            setCourseProgress(language, response.data);
          }

          return response;
        }),
    );

    // from the progress in hand rather than the server's answer: waiting for that would leave
    // nothing to type. letters this lesson opened get the next one built around them
    dealLesson(_.difference(
      lettersForLevel(progress.level, language),
      lettersForLevel(level, language),
    ));

    return saved;
  };

  // the one way a level goes down. not applied ahead of the server: a reset it refused would leave
  // the page at level 1 and the account where it was.
  //
  // the lesson in hand was built for the level that is gone, so if it is this course's it is dealt
  // again, and an exam result waiting to be read goes with it
  const processResetCourse: LearnActions['processResetCourse'] = language => {
    const start = (progress: LearnProgress) => {
      setCourseProgress(language, progress);

      if (languageOf(getState().user.keyboard) === language) {
        patch({ exam: null });
        dealLesson();
      }
    };

    let reset = false;

    return processAction(
      () => {
        start(_.cloneDeep(defaults.learn.progress[language]));
        anonymousState.path('learn', _.pick(getState().learn, ['progress', 'tip']));
        reset = true;
      },
      () => fetchJSON(`/api/learn/${language}`, { method: 'DELETE' })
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
    const { rest } = getState().learn.lesson;

    setCharToType(rest ? rest[0] : null);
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

    typeOnLesson,

    updateCharToType,

    processFinishLesson,

    typeCharacter: character => {
      const { lesson, tally } = getState().learn;
      const { rest } = lesson;

      const charToType = rest[0];

      // between lessons: the keypad still answers, but there is nothing to score
      if (!charToType) {
        typeChar(character);

        return;
      }

      const hit = charToType === character;

      typeChar(character, !hit);

      const { lastAt } = getState().main.sessionStatistic;
      // the character asked for comes first, so a typo is charged to the key that was missed
      addTouch(charToType, character);

      // the gap `addTouch` has just measured. a pause past the ceiling is still in it, and
      // `reachTime` drops it
      const gap = lastAt === undefined ? null : getState().main.sessionStatistic.lastAt! - lastAt;

      const { keys } = getState().main;
      const shifted = takesShift(keys, charToType);
      const withShift = takesShift(keys, character);

      // a space separates words rather than being a letter with a score, so it has no mastery
      const next = charToType === ' '
        ? tally
        : unitsOf(charToType).reduce((sum, unit) => {
          const landed = lands(unit, charToType, character, withShift);

          return addToTally(sum, unit, landed, reachTime(lesson, landed, shifted, gap));
        }, tally);

      patch(learn => ({ tally: next, lesson: { ...learn.lesson, missed: !hit } }));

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
