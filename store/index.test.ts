// drives the store's actions — the layer SSR never reaches and the browser is otherwise
// the only way to. no network is touched: every action that persists goes through
// processAction, which only calls the server for a signed-in visitor, and these stores
// have no email
import * as _ from 'lodash-es';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { defaults } from 'constants/defaultState';
import {
  CAPITALS, COURSES, INITIAL_LETTERS, LESSON_EVIDENCE, MASTERY_SAMPLES, MASTERY_THRESHOLD,
  REACH_CEILING_MS, WEAK_ALLOWED,
  lettersForLevel, masteryOf, nextLetter, unitsOf,
} from 'constants/learn';
import { pickLessonKind } from 'constants/lessonKinds';
import { keyboards, languages } from 'constants/languages';
import { LANGUAGE_NAMES } from 'constants/languages/types';
import type { LanguageName } from 'constants/languages/types';
import { ANONYMOUS_STATE } from 'constants/cookies';
import { anonymousState, generateLearnLesson, mergeState } from 'utils';
import {
  COMBINATION_REPEATS, COMBINATION_ROUNDS, FIRST_LINES, LAST_LINES, LINE_CHARS,
  combinationsForLetters, linesFor, wordsForLetters,
} from 'utils/generateLearnLesson';
import { sessionFrom } from 'utils/session';
import { LETTERS } from 'utils/anonymousState';

import { actionsFor } from './actions';
import { createAppStore, serialize } from './index';
import {
  carryOver, changeKeyboard, clearAppData, init, restoreLetters,
} from './bootstrap';
import { createPracticeActions } from './slices/modes/practice';
import { createRaceActions } from './slices/modes/race';
import {
  LESSON_LETTERS, createLearnActions, isNewcomer, lessonFor, lessonMetrics, tipFor,
} from './slices/modes/learn';
import type { AppStore, Store } from './types';
import type { LearnProgress, LetterMastery } from 'constants/learn';
import type { RequestParams } from 'utils/api';

// the same seed a first-time visitor gets
const makeStore = (): AppStore => createAppStore(mergeState({}, defaults));

// the practice mode's actions are built over the store rather than kept in it, and actionsFor
// hands back the same bag every time — exactly what usePracticeActions gets in a component
const practiceActions = (store: AppStore) => actionsFor(store, createPracticeActions);
const learnActions = (store: AppStore) => actionsFor(store, createLearnActions);

const englishKeys = _.find(keyboards, { name: 'english' })!.keys;

// a layout of each language, for the lessons a course deals on it
const keysOf = (language: LanguageName) => _.find(keyboards, { language })!.keys;

// the english course, which every store here types in unless it switches layouts
const EN = COURSES.english;
const unlockedAt = (level: number) => lettersForLevel(level, 'english');
const englishOf = (store: AppStore) => store.getState().learn.progress.english;

// a lesson's kind is drawn at random, and combinations are not recorded — so a test about what a
// recorded lesson leaves behind deals itself one rather than taking the draw
const dealWords = (store: AppStore) => {
  const { level, letters } = englishOf(store);

  learnActions(store).setCurrentLesson({
    kind: 'words',
    note: null,
    text: generateLearnLesson({
      kind: 'words', language: 'english', keys: englishKeys, letters: unlockedAt(level), mastery: letters,
    }),
  });
};

// collects what the store would have sent. the action is swapped out in place rather than
// `fetch` being stubbed, because every action reaches the others through `get()`, which reads
// the live state — and the request shape is fetch.ts's business rather than a caller's
const postedBodies = (store: AppStore): unknown[] => {
  const bodies: unknown[] = [];

  store.setState({
    fetchJSON: <T>(url: string, params?: RequestParams) => {
      bodies.push(params?.body);

      return Promise.resolve({ data: undefined as T, ok: true, status: 200 });
    },
  });

  return bodies;
};

describe('store construction', () => {
  it('gives every slice its data', () => {
    const store = makeStore();
    const state = store.getState();

    expect(Object.keys(serialize(store)).sort()).toStrictEqual(
      ['fetch', 'learn', 'main', 'practice', 'race', 'user'],
    );

    expect(state.user.keyboard).toBe('english');
    expect(state.learn.progress.english.level).toBe(1);
    expect(state.practice.id, 'no run until one is begun').toBeNull();
    expect(state.fetch.anonymousToken).toBeNull();
    expect(state.main.keys.length).toBeGreaterThan(20);
  });

  it('serializes the data and none of the actions', () => {
    const store = makeStore();

    init(store);

    const payload = serialize(store);

    expect(Object.values(payload).every(slice => (
      Object.values(slice).every(value => typeof value !== 'function')
    )), 'no functions in the payload').toBe(true);

    // a Set, a Map or a Date would survive a value comparison as {} or a string, so the
    // shape is checked too — those are exactly what convertListsToSets existed to repair
    expect(JSON.parse(JSON.stringify(payload)), 'round-trips as json')
      .toStrictEqual(withoutUndefined(payload));

    expect(Array.isArray(payload.main.pressedKeys)).toBe(true);
    expect(Array.isArray(payload.learn.progress.english.letters)).toBe(true);
    expect(Array.isArray(payload.main.sessionStatistic.confusions)).toBe(true);
  });

  it('lets preloaded state replace the initial slices', () => {
    const hydrated = createAppStore({ user: { ...defaults.user, keyboard: 'russian' } });

    expect(hydrated.getState().user.keyboard).toBe('russian');
    expect(typeof hydrated.getState().setUserState, 'actions survive').toBe('function');
  });

  it('keeps two stores apart', () => {
    const a = makeStore();
    const b = makeStore();

    a.getState().setUserState({ line: { whitespace: false } });

    expect(a.getState().user.line.whitespace).toBe(false);
    expect(b.getState().user.line.whitespace).toBe(true);
  });

  it('never aliases constants/defaultState', () => {
    const state = makeStore().getState();

    expect(state.user).not.toBe(defaults.user);
    expect(state.user.metronome).not.toBe(defaults.user.metronome);
    expect(state.practice).not.toBe(defaults.practice);
  });
});

describe('the keypad', () => {
  // this runs inside init(), which runs during the render, so a stored name no layout answers
  // for is not a board that draws oddly — it is every page for that account answering 500.
  // the controller and the column both refuse one now; this is the last of the three, and the
  // only one that helps an account where a bad value is already stored
  it('falls back to the default layout rather than throwing on an unknown one', () => {
    const store = makeStore();

    store.setState({ user: { ...store.getState().user, keyboard: 'klingon' as never } });

    expect(() => store.getState().getKeysFromKeyboard()).not.toThrow();
    expect(store.getState().main.keys.length, 'the english board').toBeGreaterThan(0);
  });

  it('unions and subtracts pressed keys', () => {
    const store = makeStore();

    store.getState().pressKeys(['KeyA', 'Left Shift']);
    store.getState().pressKeys(['KeyA', 'KeyB']);
    expect(store.getState().main.pressedKeys).toStrictEqual(['KeyA', 'Left Shift', 'KeyB']);

    store.getState().unPressKeys(['KeyA']);
    expect(store.getState().main.pressedKeys).toStrictEqual(['Left Shift', 'KeyB']);
  });

  // the touch is charged to the character that was *asked for*, which is the whole point of
  // addTouch taking two of them: charging it to the key that was pressed left the key nobody
  // can type looking clean and blamed whichever neighbour turned up instead
  it('tallies hits and typos against the character asked for, and times each one', () => {
    vi.useFakeTimers();

    try {
      const store = makeStore();
      const { addTouch } = store.getState();

      addTouch('a', 'a');
      vi.advanceTimersByTime(100);
      addTouch('a', 'a');
      vi.advanceTimersByTime(150);
      addTouch('a', 's');
      vi.advanceTimersByTime(50);
      addTouch('b', 'n');

      const { presses, confusions } = store.getState().main.sessionStatistic;

      // the first keystroke has nothing to be timed against: counted, charged nothing
      expect(presses).toStrictEqual([
        {
          character: 'a', hits: 2, typos: 1, totalMs: 250, untimed: 1,
        },
        { character: 'b', typos: 1, totalMs: 50 },
      ]);

      expect(confusions, 'what arrived instead, per pair').toStrictEqual([
        { expected: 'a', actual: 's', count: 1 },
        { expected: 'b', actual: 'n', count: 1 },
      ]);
    }
    finally {
      vi.useRealTimers();
    }
  });

  // a gap that long is somebody who has stopped typing rather than reached slowly, and any of
  // it would otherwise land on the one character they stopped at — and stay there, summed with
  // every past session, at the top of *Slowest to reach*
  it('charges a keystroke after a pause nothing rather than the pause', () => {
    vi.useFakeTimers();

    try {
      const store = makeStore();
      const { addTouch } = store.getState();

      addTouch('a', 'a');
      vi.advanceTimersByTime(600_000);
      addTouch('b', 'b');

      expect(store.getState().main.sessionStatistic.presses).toStrictEqual([
        {
          character: 'a', hits: 1, totalMs: 0, untimed: 1,
        },
        {
          character: 'b', hits: 1, totalMs: 0, untimed: 1,
        },
      ]);
    }
    finally {
      vi.useRealTimers();
    }
  });

  it('files an untimed keystroke at its key’s own average, or the run’s', () => {
    vi.useFakeTimers();

    try {
      const store = makeStore();
      const { addTouch, setStartTypingTime } = store.getState();

      // a is first and so untimed, then timed at 100 and 300; b only ever comes after a pause
      setStartTypingTime(Date.now());
      addTouch('a', 'a');
      vi.advanceTimersByTime(100);
      addTouch('a', 'a');
      vi.advanceTimersByTime(300);
      addTouch('a', 'a');
      vi.advanceTimersByTime(60_000);
      addTouch('b', 'b');

      const { sessionStatistic } = store.getState().main;
      const session = sessionFrom({ keyboard: 'english', mode: 'learn' }, sessionStatistic);

      expect(session!.presses, 'the count stays in the browser').toStrictEqual([
        // 400 over two timed keystrokes, and the third is given their 200
        { character: 'a', hits: 3, totalMs: 600 },
        // nothing of its own to go on, so the run's 200 a keystroke
        { character: 'b', hits: 1, totalMs: 200 },
      ]);
    }
    finally {
      vi.useRealTimers();
    }
  });

  it('does not carry a zeroed session into the next one', () => {
    const store = makeStore();

    store.getState().addTouch('a', 'a');
    store.getState().clearSessionStatistic();
    expect(store.getState().main.sessionStatistic).toStrictEqual({
      presses: [],
      confusions: [],
      start: undefined,
      lastAt: undefined,
    });

    store.getState().addTouch('z', 'z');
    expect(store.getState().main.sessionStatistic.presses).toHaveLength(1);
  });

  it('lights the keypad and releases it after 100ms', async () => {
    const store = makeStore();

    init(store);
    store.getState().typeChar('a', true);

    expect(store.getState().main.pressedKeys.length, 'pressed').toBeGreaterThan(0);
    expect(store.getState().main.pressedWrongKeys.length, 'pressed wrong').toBeGreaterThan(0);

    await new Promise(resolve => {
      setTimeout(resolve, 150);
    });

    expect(store.getState().main.pressedKeys).toStrictEqual([]);
    expect(store.getState().main.pressedWrongKeys).toStrictEqual([]);
  });

  // the caret says a miss for as long as the line waits, where the key only flashes
  it('holds a miss until the right key lands, and no run opens on the last one\'s', () => {
    const store = makeStore();

    init(store);

    const { typeCharacter, updateCharToType } = learnActions(store);
    const first = store.getState().learn.lesson.rest[0];

    typeCharacter('~');
    expect(store.getState().main.missed, 'missed').toBe(true);

    typeCharacter(first);
    expect(store.getState().main.missed, 'landed').toBe(false);

    typeCharacter('~');
    updateCharToType();
    expect(store.getState().main.missed, 'a line shown afresh').toBe(false);
  });
});

describe('the learn mode', () => {
  it('loads the keyboard and generates a lesson on init', () => {
    const store = makeStore();

    init(store);

    const state = store.getState();

    expect(state.main.keys.length, 'keys loaded').toBeGreaterThan(20);
    expect(state.learn.lesson.rest.length, 'lesson generated').toBeGreaterThan(10);
    expect(state.learn.lesson.typed).toBe('');
    expect(state.learn.progress.english.level, 'a first-time visitor starts at the beginning').toBe(1);
  });

  it('only ever asks for letters the level has unlocked', () => {
    const store = makeStore();

    init(store);

    const allowed = new Set([...unlockedAt(1), ' ']);
    const asked = [...store.getState().learn.lesson.rest];

    expect(asked.filter(character => !allowed.has(character))).toStrictEqual([]);
  });

  it('advances the lesson and scores the touch', () => {
    const store = makeStore();

    init(store);

    const first = store.getState().learn.lesson.rest[0];

    learnActions(store).typeCharacter(first);

    const state = store.getState();

    expect(state.learn.lesson.typed).toBe(first);
    expect(state.main.sessionStatistic.presses).toStrictEqual([
      {
        character: first, hits: 1, totalMs: 0, untimed: 1,
      },
    ]);
    expect(state.learn.tally, 'the lesson counts the letter for itself too').toStrictEqual([
      {
        character: first, typed: 1, mistakes: 0, timed: 0, totalMs: 0,
      },
    ]);

    // the keypad reads the character as well as its ids, to know whether to wait before lighting
    expect(state.main.charToType).toBe(state.learn.lesson.rest[0]);
    expect(state.main.idCharsToType.length).toBeGreaterThan(0);
  });

  // a reach is timed only where it says how well the key is known: not a word's first letter,
  // which also times reading the word, and not the keystroke that finally lands a missed one
  it('times a reach only inside a word, and only at the first try', () => {
    vi.useFakeTimers();

    try {
      const store = makeStore();

      init(store);

      const type = (characters: string) => [...characters].forEach(character => {
        vi.advanceTimersByTime(300);

        learnActions(store).typeCharacter(character);
      });

      learnActions(store).setCurrentLesson({ kind: 'words', note: null, text: 'ate tea' });

      // a, t; a miss on e and the e that lands it; the space; t, e — and the last a is left, so
      // the lesson does not end and file the tally away
      type('atxe te');

      expect(_.sortBy(store.getState().learn.tally, 'character')).toStrictEqual([
        {
          character: 'a', typed: 1, mistakes: 0, timed: 0, totalMs: 0,
        },
        {
          character: 'e', typed: 3, mistakes: 1, timed: 1, totalMs: 300,
        },
        {
          character: 't', typed: 2, mistakes: 0, timed: 1, totalMs: 300,
        },
      ]);

      // a drill flatters speed, so it times nothing at all
      learnActions(store).setCurrentLesson({ kind: 'combinations', note: null, text: 'at at' });

      type('at');

      expect(store.getState().learn.tally.every(({ timed }) => timed === 0)).toBe(true);
    }
    finally {
      vi.useRealTimers();
    }
  });

  // one moment of thought mid-word is a slow reach, and counted as one — but no slower than the
  // ceiling, or it would sink whichever letter it landed on
  it('counts a pause inside a word as a reach of a second at most', () => {
    vi.useFakeTimers();

    try {
      const store = makeStore();

      init(store);

      learnActions(store).setCurrentLesson({ kind: 'words', note: null, text: 'ate' });
      learnActions(store).typeCharacter('a');
      vi.advanceTimersByTime(3000);
      learnActions(store).typeCharacter('t');

      expect(store.getState().learn.tally.find(({ character }) => character === 't'))
        .toMatchObject({ timed: 1, totalMs: REACH_CEILING_MS });
    }
    finally {
      vi.useRealTimers();
    }
  });

  it('scores a capital as its letter and Shift apart, and times neither', () => {
    vi.useFakeTimers();

    try {
      const store = makeStore();

      init(store);

      const type = (characters: string) => [...characters].forEach(character => {
        vi.advanceTimersByTime(300);

        learnActions(store).typeCharacter(character);
      });

      learnActions(store).setCurrentLesson({ kind: 'words', note: null, text: 'tAte' });

      // t; the right key without Shift, then Shift with the wrong key, then the capital that lands;
      // t — and the last e is left, so the lesson does not end
      type('taTAt');

      expect(_.sortBy(store.getState().learn.tally, 'character')).toStrictEqual([
        {
          character: 'a', typed: 3, mistakes: 1, timed: 0, totalMs: 0,
        },
        {
          character: 't', typed: 2, mistakes: 0, timed: 1, totalMs: 300,
        },
        {
          character: CAPITALS, typed: 3, mistakes: 1, timed: 0, totalMs: 0,
        },
      ]);

      // Shift held over the wrong key is Shift landed, even where the key has no case to show it
      learnActions(store).setCurrentLesson({ kind: 'words', note: null, text: 'tAt' });

      type('t!A');

      expect(_.sortBy(store.getState().learn.tally, 'character')).toStrictEqual([
        {
          character: 'a', typed: 2, mistakes: 1, timed: 0, totalMs: 0,
        },
        {
          character: 't', typed: 1, mistakes: 0, timed: 0, totalMs: 0,
        },
        {
          character: CAPITALS, typed: 2, mistakes: 0, timed: 0, totalMs: 0,
        },
      ]);
    }
    finally {
      vi.useRealTimers();
    }
  });

  it('scores a typo without advancing the lesson', () => {
    const store = makeStore();

    init(store);

    const { rest } = store.getState().learn.lesson;
    const wrong = rest[0] === 'q' ? 'w' : 'q';

    learnActions(store).typeCharacter(wrong);

    const state = store.getState();

    expect(state.learn.lesson.typed).toBe('');
    expect(state.learn.lesson.rest).toBe(rest);

    // charged to the character the lesson asked for, not to the one that was pressed
    expect(state.main.sessionStatistic.presses).toStrictEqual([
      {
        character: rest[0], typos: 1, totalMs: 0, untimed: 1,
      },
    ]);
    expect(state.main.sessionStatistic.confusions).toStrictEqual([
      { expected: rest[0], actual: wrong, count: 1 },
    ]);
    expect(state.learn.tally).toStrictEqual([
      {
        character: rest[0], typed: 1, mistakes: 1, timed: 0, totalMs: 0,
      },
    ]);
  });

  it('generates the next lesson when one is finished, and scores the one that ended', () => {
    const store = makeStore();

    init(store);

    const { rest } = store.getState().learn.lesson;

    rest.split('').forEach(character => learnActions(store).typeCharacter(character));

    const { lesson, tally } = store.getState().learn;
    const { letters } = englishOf(store);

    expect(lesson.typed, 'a fresh lesson, not the finished one').toBe('');
    expect(lesson.rest.length, 'a new lesson was generated').toBeGreaterThan(10);
    expect(tally, 'the tally starts again with the lesson').toStrictEqual([]);

    // a clean lesson, so every letter it asked for scored — and the space between the words
    // is not a letter and carries no mastery of its own
    expect(letters.length).toBeGreaterThan(0);
    expect(letters.every(letter => letter.mistakes === 0 && letter.accuracy === 1)).toBe(true);
    expect(letters.some(letter => letter.character === ' ')).toBe(false);
  });

  it('keeps every finished lesson in the history the tiles read out', () => {
    vi.useFakeTimers();

    try {
      const store = makeStore();

      init(store);

      const typeWholeLesson = () => {
        dealWords(store);

        const { rest } = store.getState().learn.lesson;

        rest.split('').forEach(character => {
          vi.advanceTimersByTime(200);

          learnActions(store).typeCharacter(character);
        });
      };

      typeWholeLesson();

      const first = store.getState().learn;

      expect(first.history).toHaveLength(1);
      expect(first.history[0].accuracy, 'typed clean').toBe(100);
      expect(first.history[0].wpm).toBeGreaterThan(0);
      expect(first.run, 'the next lesson counts from zero').toStrictEqual({
        startedAt: null, typed: 0, mistakes: 0,
      });

      typeWholeLesson();

      const second = store.getState().learn;

      expect(second.history, 'the next lesson is added after it').toHaveLength(2);
      expect(second.history[0]).toStrictEqual(first.history[0]);
    }
    finally {
      vi.useRealTimers();
    }
  });

  it('unlocks the next level once no more than one letter is under the threshold', () => {
    const store = makeStore();

    init(store);

    const mastered = unlockedAt(1).slice(WEAK_ALLOWED).map(character => ({
      character,
      typed: MASTERY_SAMPLES,
      mistakes: 0,
    }));

    learnActions(store).processFinishLesson(mastered);

    const { level, letters } = englishOf(store);

    expect(letters.every(letter => letter.mastery >= MASTERY_THRESHOLD)).toBe(true);
    expect(letters.length, 'and one not typed at all').toBe(unlockedAt(1).length - WEAK_ALLOWED);
    expect(level, 'one letter further into the alphabet').toBe(2);
    expect(unlockedAt(level).length).toBe(unlockedAt(1).length + 1);
  });

  it('moves the tip one along per lesson, and a later sitting picks up where it left off', () => {
    const store = makeStore();

    init(store);

    expect(tipFor(store.getState().learn), 'a first visit opens on the first tip').toBe(0);

    // a lesson's worth of letters, landed through a few misses
    const tally = [{ character: unlockedAt(1)[0], typed: LESSON_LETTERS + 3, mistakes: 3 }];

    learnActions(store).processFinishLesson(tally);
    learnActions(store).processFinishLesson(tally);

    expect(tipFor(store.getState().learn), 'one per lesson, not one per letter').toBe(2);

    // a later sitting gets the progress back and nothing else, as it would from the cookie
    const later = makeStore();

    learnActions(later).setProgress(store.getState().learn.progress);

    expect(tipFor(later.getState().learn), 'the misses are not lessons').toBe(2);
  });

  it('takes a visitor for new until their first lesson ends, and never again', () => {
    const store = makeStore();
    const isNew = (of: AppStore) => isNewcomer(of.getState().learn);

    init(store);

    expect(isNew(store)).toBe(true);

    learnActions(store).processFinishLesson([
      { character: unlockedAt(1)[0], typed: 5, mistakes: 0 },
    ]);

    expect(isNew(store)).toBe(false);

    // an account keeps no count of lessons, so its scores speak for it
    const account = makeStore();

    learnActions(account).setProgress(store.getState().learn.progress);

    expect(isNew(account)).toBe(false);

    // and its history once the course has been started over
    const again = makeStore();

    learnActions(again).setHistory([{ typed: 50, mistakes: 0, ms: 60_000 }]);

    expect(isNew(again)).toBe(false);
  });

  it('leans the next lesson towards the letter that is going badly', () => {
    const store = makeStore();

    init(store);

    // everything learnt at first, down to the newest letter, which is a rare enough one
    const level = 5;
    const letters = unlockedAt(level);
    const weak = letters.at(-1)!;

    learnActions(store).setProgress({
      ...store.getState().learn.progress,
      english: {
        level,
        letters: letters.map(character => ({
          character, typed: 100, mistakes: 0, accuracy: 1, timed: 0, ms: 0, mastery: 100,
        })),
      },
    });

    const share = (lesson: string) => (
      [...lesson].filter(character => character === weak).length / lesson.length
    );

    // one lesson is a sample, so both figures are the average of several: the weighting is a
    // preference between words or joins, not a guarantee about any single draw — and it holds
    // whichever kind the lesson is dealt as
    const averageShare = () => _.mean(
      _.times(40, () => share(
        lessonFor(store.getState().user.keyboard, store.getState().learn).text,
      )),
    );

    // the letters are not evenly spread through english, so the comparison is against this
    // same letter's share before it went badly rather than against 1/n
    const flat = averageShare();

    // and then a lesson that missed it every time it was asked for
    learnActions(store).processFinishLesson([
      { character: weak, typed: LESSON_EVIDENCE, mistakes: LESSON_EVIDENCE },
    ]);

    expect(averageShare(), 'the weak letter turns up more often than it did')
      .toBeGreaterThan(flat);
  });

  it('gives half of every lesson to the one letter under the threshold, however rare it is', () => {
    // level 21 has just opened q, which seventeen words carry against n's two hundred, and
    // everything before it is done
    const letters = unlockedAt(21);
    const rare = letters.at(-1)!;
    const mastery = letters.filter(letter => letter !== rare).map(character => ({
      character, typed: MASTERY_SAMPLES, mistakes: 0, accuracy: 1, timed: 0, ms: 0, mastery: 100,
    }));

    const words = _.times(20, () => generateLearnLesson({
      kind: 'words', language: 'english', keys: englishKeys, letters, mastery,
    }).split(' ')).flat();

    const share = words.filter(word => word.includes(rare)).length / words.length;

    expect(share, 'about half the words carry it').toBeGreaterThan(0.35);
    expect(share).toBeLessThan(0.65);

    // the frequency list has no join with q in it, so these are the ones taken from the words
    const drills = _.times(20, () => generateLearnLesson({
      kind: 'combinations', language: 'english', keys: englishKeys, letters, mastery,
    }));

    expect(_.mean(drills.map(text => text.split(rare).length - 1)), 'and so do the joins')
      .toBeGreaterThan(LESSON_EVIDENCE);
  });

  // the lowest score used to take the whole half, so a letter typed clean but short of its hundred
  // touches hardly turned up until the missed one had caught up with it
  it('drills a letter that is only short of touches as much as one that is missed', () => {
    const letters = unlockedAt(21);
    const [short, missed] = ['j', 'x'];

    const mastery = letters.map(character => ({
      character, typed: MASTERY_SAMPLES, mistakes: 0, accuracy: 1, timed: 0, ms: 0, mastery: 100,
      ...character === short && { typed: 70, mastery: 70 },
      ...character === missed && { mistakes: 60, accuracy: 0.4, mastery: 40 },
    }));

    const deal = (kind: 'words' | 'combinations') => _.times(60, () => generateLearnLesson({
      kind, language: 'english', keys: englishKeys, letters, mastery,
    }).split(' ')).flat();

    const words = deal('words');
    const joins = deal('combinations');

    [short, missed].forEach(letter => {
      const shareIn = (pieces: string[]) => (
        pieces.filter(piece => piece.includes(letter)).length / pieces.length
      );

      expect(shareIn(words), `${letter}, a third of the words`).toBeGreaterThan(0.25);
      expect(shareIn(words)).toBeLessThan(0.45);
      expect(shareIn(joins), `${letter}, a third of the joins or more`).toBeGreaterThan(0.25);
    });
  });
});

// the kinds of lesson Learn deals: words twice as often as combinations, combinations built out of
// unlocked letters alone, a drill that scores the letters without writing down its speed, and
// connected prose once there is enough open to write it
describe('the learn mode’s kinds of lesson', () => {
  // the line wraps at a space and keeps the space at the end of the line it closes, so this is
  // where a lesson ends at LINE_CHARS to a line: on which one, and how much of it is taken
  const endOf = (text: string) => text.split(' ').reduce(({ line, used }, token) => (
    used + token.length + 1 > LINE_CHARS
      ? { line: line + 1, used: token.length + 1 }
      : { line, used: used + token.length + 1 }
  ), { line: 1, used: 0 });

  const linesOf = (text: string) => endOf(text).line;

  const mastered = (letters: string[]) => letters.map(character => ({
    character, typed: 100, mistakes: 0, accuracy: 1, timed: 20, ms: 400, mastery: 100,
  }));

  it('deals combinations one time in three until prose can be written, and one in five after', () => {
    LANGUAGE_NAMES.forEach(language => {
      _.range(1, COURSES[language].maxLevel + 1).forEach(level => {
        const letters = lettersForLevel(level, language);
        const drawn = _.countBy(_.times(15), i => pickLessonKind(letters, (i + 0.5) / 15));
        const prose = letters.includes(CAPITALS) && letters.includes('.');

        expect(drawn, `${language} level ${level}`).toStrictEqual(prose
          ? { words: 6, combinations: 3, prose: 6 }
          : { words: 10, combinations: 5 });
      });
    });
  });

  it.each(LANGUAGE_NAMES)('builds %s prose out of whole passages, none of them twice or twice running', language => {
    const { order, maxLevel } = COURSES[language];
    const passages = _.find(languages, { name: language })!.learnPassages!;
    const first = Math.max(order.indexOf(CAPITALS), order.indexOf('.')) - INITIAL_LETTERS + 2;

    _.range(first, maxLevel + 1).forEach(level => {
      const letters = lettersForLevel(level, language);
      const allowed = new Set([...letters, ' ']);

      // a letter or a mark under the threshold pulls on the draw, so each takes a turn at it
      let previous = '';

      [null, ...letters].forEach(weak => {
        const text = generateLearnLesson({
          kind: 'prose',
          language,
          keys: keysOf(language),
          letters,
          mastery: mastered(letters.filter(letter => letter !== weak)),
          previous,
          maxChars: LINE_CHARS * LAST_LINES,
        });

        const used = passages.filter(passage => text.includes(passage));

        expect([...text].flatMap(unitsOf).filter(unit => !allowed.has(unit)), text)
          .toStrictEqual([]);
        expect(_.sumBy(used, 'length') + used.length - 1, `whole, and once each: ${text}`)
          .toBe(text.length);
        expect(used.filter(passage => previous.includes(passage))).toStrictEqual([]);
        expect(linesOf(text), text).toBeGreaterThanOrEqual(LAST_LINES - 1);
        expect(linesOf(text), text).toBeLessThanOrEqual(LAST_LINES);

        previous = text;
      });
    });
  });

  // random words could leave a letter out, and an exam once came up without a j
  it.each(LANGUAGE_NAMES)('asks for everything the %s course teaches in every exam', language => {
    const { order } = COURSES[language];
    const { learnExams: exams = [] } = _.find(languages, { name: language })!;

    expect(exams.length).toBeGreaterThan(1);

    exams.forEach(text => {
      const units = new Set([...text.replaceAll(' ', '')].flatMap(unitsOf));

      expect(_.difference(order, [...units]), `left out of: ${text}`).toStrictEqual([]);
      expect(_.difference([...units], order), `not taught: ${text}`).toStrictEqual([]);
      expect(linesOf(text), text).toBe(LAST_LINES);

      const next = _.times(20, () => generateLearnLesson({
        kind: 'exam', language, keys: keysOf(language), letters: order, mastery: [], previous: text,
      }));

      expect(next, 'the same one does not come twice running').not.toContain(text);
      expect(_.difference(next, exams)).toStrictEqual([]);
    });
  });

  // the joins a letter or a mark is in, commonest first. a mark that sits after a word is in none
  const joinsOf = (language: LanguageName, letters: string[], unit: string) => (
    combinationsForLetters(language, keysOf(language), letters, [unit])
  );

  const carries = (join: string, unit: string) => [...join].flatMap(unitsOf).includes(unit);

  // every way a combinations lesson is dealt: with nothing weak, with everything, with each letter
  // weak in turn, and with the newest letter or two just opened
  it.each(LANGUAGE_NAMES)('types each of the %s joins four times running and brings every one back', language => {
    _.range(1, COURSES[language].maxLevel + 1).forEach(level => {
      const letters = lettersForLevel(level, language);
      const allowed = new Set([...letters, ' ']);
      const lines = linesFor(level, language);

      const deals = [
        { name: 'nothing weak', mastery: mastered(letters), opened: [], asks: [] },
        { name: 'all weak', mastery: [], opened: [], asks: letters },
        {
          name: 'two weak',
          mastery: mastered(_.dropRight(letters, 2)),
          opened: [],
          asks: _.takeRight(letters, 2),
        },
        ...letters.map(weak => ({
          name: `${weak} weak`, mastery: mastered(_.without(letters, weak)), opened: [], asks: [weak],
        })),
        ...[1, 2].map(count => ({
          name: `${count} opened`,
          mastery: mastered(_.dropRight(letters, count)),
          opened: _.takeRight(letters, count),
          asks: _.takeRight(letters, count),
        })),
      ];

      deals.forEach(({ name, mastery, opened, asks }: {
        name: string; mastery: LetterMastery[]; opened: string[]; asks: string[];
      }) => {
        const text = generateLearnLesson({
          kind: 'combinations',
          language,
          keys: keysOf(language),
          letters,
          mastery,
          opened,
          maxChars: LINE_CHARS * lines,
        });

        const what = `${language} level ${level}, ${name}: ${text}`;

        // empty only when nothing it should drill is in a join, and is then dealt as words
        const carried = asks.filter(unit => joinsOf(language, letters, unit).length);

        if (asks.length && !carried.length) {
          expect(text, what).toBe('');

          return;
        }

        expect([...text].flatMap(unitsOf).filter(unit => !allowed.has(unit)), what)
          .toStrictEqual([]);

        // a run is a join and how many times it is typed before another takes over
        const runs = text.split(' ').reduce<{ join: string; times: number }[]>((all, join) => {
          const run = all.at(-1);

          return run?.join === join
            ? [...all.slice(0, -1), { join, times: run.times + 1 }]
            : [...all, { join, times: 1 }];
        }, []);

        const whole = runs.filter(({ times }) => times === COMBINATION_REPEATS);
        const rounds = _.countBy(whole, 'join');
        const joins = _.uniq(_.map(runs, 'join'));

        expect(joins.length, `more than one to take turns: ${what}`).toBeGreaterThan(1);

        // a letter just opened brings its commonest join, and a weak one is in half of them — or a
        // little less, at a long lesson's eleven joins to the five some marks have. two share them
        // out, and when everything is weak a lesson has no room for a join of each
        carried.forEach(unit => {
          if (opened.length) {
            expect(joins, `${unit} opens: ${what}`).toContain(joinsOf(language, letters, unit)[0]);
          }
          else if (carried.length <= 2) {
            expect(
              joins.filter(join => carries(join, unit)).length / joins.length,
              `${unit} has its share: ${what}`,
            ).toBeGreaterThanOrEqual(carried.length === 1 ? 0.4 : 0.2);
          }
        });

        // the last may be cut short by the end of the line, and no other
        expect(runs.slice(0, -1).filter(run => !whole.includes(run)), what).toStrictEqual([]);
        expect(_.last(runs)!.times, what).toBeLessThanOrEqual(COMBINATION_REPEATS);

        joins.forEach(join => {
          expect(rounds[join], `${join} comes back: ${what}`)
            .toBeGreaterThanOrEqual(COMBINATION_ROUNDS);
        });

        expect(_.max(_.values(rounds))! - _.min(_.values(rounds))!, `evenly: ${what}`)
          .toBeLessThanOrEqual(2);

        // and what is left at the end is too short for any join that could have filled it: not the
        // one just typed, and not the last whole run's, which the filler may not be — it would
        // follow itself. that one can fit in what is left, and nothing may then be put there
        // without cutting a second run short
        const { line, used } = endOf(text);
        const before = _.last(whole)?.join;

        expect(line, what).toBe(lines);
        expect(
          joins.filter(join => ![_.last(runs)!.join, before].includes(join)
            && used + join.length + 1 <= LINE_CHARS),
          `room for another: ${what}`,
        ).toStrictEqual([]);
      });
    });
  }, 20_000);

  it('deals words in place of combinations only while all that is weak is in no join', () => {
    const store = makeStore();

    init(store);

    const { learn } = store.getState();
    const level = EN.order.indexOf(',') - INITIAL_LETTERS + 2;

    const deal = (...weak: string[]) => {
      const letters = mastered(_.difference(unlockedAt(level), weak));
      const progress = { ...learn.progress, english: { level, letters } };

      return _.times(60, () => lessonFor('english', { ...learn, progress }));
    };

    expect(_.uniq(_.map(deal(','), 'kind')).sort()).toStrictEqual(['prose', 'words']);

    const drills = deal(',', 'q').filter(({ kind }) => kind === 'combinations');

    expect(drills.length, 'a weak mark does not keep a letter’s joins back').toBeGreaterThan(0);
    expect(drills.filter(({ text }) => !text.includes('q'))).toStrictEqual([]);
  });

  // once a small pool has been gone through it starts over, and the piece it ended on is only kept
  // from coming next: left out of the whole round, it fell behind the others
  it('goes through a small pool of words evenly', () => {
    const letters = unlockedAt(1);
    const pool = wordsForLetters('english', letters);

    _.times(50, () => {
      const words = generateLearnLesson({
        kind: 'words',
        language: 'english',
        keys: englishKeys,
        letters,
        mastery: mastered(letters),
        maxChars: LINE_CHARS * LAST_LINES,
      }).split(' ');

      // the last words are whatever still fits, so they are left out of the count
      const dealt = _.countBy(words.slice(0, -pool.length));
      const counts = pool.map(word => dealt[word] ?? 0);

      expect(_.max(counts)! - _.min(counts)!, words.join(' ')).toBeLessThanOrEqual(1);
      expect(words.filter((word, index) => word === words[index + 1])).toStrictEqual([]);
    });
  });

  // a sweep of 560 lessons in english and 680 in russian, a few milliseconds each, so it gets more
  // than vitest's 5 s default: alone each takes under two, and under a full parallel run one once
  // ran past five
  it.each(LANGUAGE_NAMES)('fills the %s level’s lines and never spills past them, whichever the kind', language => {
    _.range(1, COURSES[language].maxLevel + 1).forEach(level => {
      const letters = lettersForLevel(level, language);
      const lines = linesFor(level, language);
      const maxChars = LINE_CHARS * lines;

      (['words', 'combinations'] as const).forEach(kind => _.times(10, () => {
        const text = generateLearnLesson({
          kind, language, keys: keysOf(language), letters, mastery: [], maxChars,
        });

        expect(linesOf(text), `${kind} at level ${level}: ${text}`).toBe(lines);
        expect(text.length).toBeLessThanOrEqual(maxChars);
      }));
    });
  }, 20_000);

  it('grows from two lines to five by the time the marks open, and deals what it says', () => {
    LANGUAGE_NAMES.forEach(language => {
      const { maxLevel, alphabetLevel } = COURSES[language];
      const lines = _.range(1, maxLevel + 1).map(level => linesFor(level, language));

      expect(lines[0], language).toBe(FIRST_LINES);
      expect(lines[alphabetLevel - 1], `${language}: the alphabet's last letter`).toBeLessThan(LAST_LINES);
      expect(lines[alphabetLevel], `${language}: the first mark`).toBe(LAST_LINES);
      expect(lines.at(-1), language).toBe(LAST_LINES);
      expect(lines.every((count, index) => index === 0 || count >= lines[index - 1])).toBe(true);
    });

    const store = makeStore();

    init(store);

    const level = EN.alphabetLevel + 1;
    const { learn } = store.getState();
    const lesson = lessonFor('english', { ...learn, progress: { ...learn.progress, english: { level, letters: [] } } });

    expect(linesOf(lesson.text), lesson.text).toBe(LAST_LINES);
  });

  // a lesson grown to five lines is not worth two and a half of the first ones for the same typing
  it('scores a lesson over two lines at most, so a longer one is worth no more', () => {
    // the same pace and the same share of misses, over two lines and over five
    const pace = (typed: number) => ({ typed, mistakes: typed / 20, ms: typed * 300 });
    const short = lessonMetrics(pace(140));
    const long = lessonMetrics(pace(320));

    expect(long.wpm).toBeCloseTo(short.wpm, 0);
    expect(long.score / short.score).toBeCloseTo(1, 1);
    expect(long.words).toBeCloseTo((LINE_CHARS * FIRST_LINES) / 5, 5);
  });

  it('dresses words in the marks the level has opened, and in no others', () => {
    _.range(EN.alphabetLevel, EN.maxLevel + 1).forEach(level => {
      const letters = unlockedAt(level);
      const allowed = new Set([...letters, ' ']);

      _.times(10, () => {
        const text = generateLearnLesson({
          kind: 'words', language: 'english', keys: englishKeys, letters, mastery: [],
        });

        expect([...text].flatMap(unitsOf).filter(unit => !allowed.has(unit)), text)
          .toStrictEqual([]);

        if (letters.includes(CAPITALS)) {
          // a sentence starts with a capital: the lesson's first word, and every one after a full
          // stop or a question mark
          const openers = [text, ...text.split(/[.?] /).slice(1)];

          expect(openers.filter(opener => opener[0] === opener[0].toLowerCase()), text)
            .toStrictEqual([]);
        }
      });
    });
  });

  it('gives half the words to a weak mark, as it would to a letter', () => {
    const letters = unlockedAt(EN.maxLevel);
    const mastery = letters.filter(letter => letter !== ',').map(character => ({
      character, typed: MASTERY_SAMPLES, mistakes: 0, accuracy: 1, timed: 0, ms: 0, mastery: 100,
    }));

    const words = _.times(20, () => generateLearnLesson({
      kind: 'words', language: 'english', keys: englishKeys, letters, mastery,
    }).split(' ')).flat();

    const share = words.filter(word => word.endsWith(',')).length / words.length;

    expect(share).toBeGreaterThan(0.35);
    expect(share).toBeLessThan(0.65);
  });

  // the end marks are one draw, where the one checked last goes short if the rates pass 1
  it('gives weak marks an even share of the words, whatever their scores', () => {
    const letters = unlockedAt(EN.maxLevel);
    const mastery = [
      ...mastered(_.difference(letters, ['.', ',', '?'])),
      ...mastered(['.', ',']).map(letter => ({ ...letter, accuracy: 0.4, mastery: 40 })),
    ];

    const words = _.times(60, () => generateLearnLesson({
      kind: 'words', language: 'english', keys: englishKeys, letters, mastery,
    }).split(' ')).flat();

    ['.', ',', '?'].forEach(mark => {
      const share = words.filter(word => word.endsWith(mark)).length / words.length;

      expect(share, mark).toBeGreaterThan(0.15);
      expect(share, mark).toBeLessThan(0.35);
    });
  });

  it('drills a letter the moment it opens, scores it, and keeps the drill off the record', () => {
    vi.useFakeTimers();

    try {
      const store = makeStore();
      const bodies = postedBodies(store);

      store.setState({ user: { ...store.getState().user, email: 'a@b.c' } });
      init(store);

      // as many as open one letter and no more
      const mastered = unlockedAt(1).slice(WEAK_ALLOWED);

      learnActions(store).processFinishLesson(mastered.map(character => ({
        character, typed: MASTERY_SAMPLES, mistakes: 0,
      })));

      const opened = nextLetter(1, 'english')!;
      const { lesson } = store.getState().learn;

      expect(lesson.kind, 'the next lesson is built around the new letter').toBe('combinations');
      expect(lesson.note, 'and says nothing, since the new letter’s card is up').toBeNull();
      expect(lesson.rest.split(' ').every(join => join.includes(opened))).toBe(true);

      lesson.rest.split('').forEach(character => {
        vi.advanceTimersByTime(200);

        learnActions(store).typeCharacter(character);
      });

      const { learn } = store.getState();

      expect(masteryOf(learn.progress.english.letters, opened), 'its letters score like any lesson’s')
        .toBeGreaterThan(0);
      expect(learn.history, 'but it is not a run the arrow reads').toStrictEqual([]);
      expect(learn.offRecord?.kind, 'the tiles read it out instead').toBe('combinations');
      expect(learn.offRecord?.run.accuracy).toBe(100);
      expect(bodies.some(body => _.isMatch(body as object, { mode: 'learn' })), 'nor written')
        .toBe(false);
      expect(store.getState().main.sessionStatistic.presses, 'and nothing rides into the next')
        .toStrictEqual([]);
    }
    finally {
      vi.useRealTimers();
    }
  });
});

// the end of the course. the rules are constants/learn.test.ts's; this is that the lesson is dealt,
// that the result waits for its card, and what the server is told
describe('the exam', () => {
  const everything = () => EN.order.map(character => ({
    character, typed: MASTERY_SAMPLES, mistakes: 0, accuracy: 1, timed: 20, ms: 400, mastery: 100,
  }));

  const atTheExam = () => {
    const store = makeStore();

    init(store);
    learnActions(store).setCourseProgress('english', {
      level: EN.maxLevel, letters: everything(), finished: false,
    });
    learnActions(store).startNewLesson();

    return store;
  };

  const typeIt = (store: AppStore, gap: number) => {
    store.getState().learn.lesson.rest.split('').forEach(character => {
      vi.advanceTimersByTime(gap);
      learnActions(store).typeCharacter(character);
    });
  };

  beforeEach(() => {
    vi.useFakeTimers();

    return () => vi.useRealTimers();
  });

  it('is the next lesson once every letter is learnt, and ends the course when it is passed', () => {
    const store = atTheExam();
    const bodies = postedBodies(store);

    store.setState({ user: { ...store.getState().user, email: 'a@b.c' } });

    expect(store.getState().learn.lesson).toMatchObject({ kind: 'exam', note: 'exam' });

    typeIt(store, 300);

    const { learn } = store.getState();

    expect(learn.exam).toMatchObject({ accuracy: 100, ms: 300, passed: true });
    expect(englishOf(store).finished).toBe(true);
    expect(learn.lesson.kind, 'and it is not dealt again').not.toBe('exam');
    expect(learn.history, 'it is typed in sentences, so it counts as a run').toHaveLength(1);
    expect(bodies.some(body => _.isMatch(body as object, { language: 'english', exam: true })))
      .toBe(true);

    learnActions(store).dismissExam();

    expect(store.getState().learn.exam).toBeNull();
  });

  it('comes round again when it is typed too slowly', () => {
    const store = atTheExam();

    typeIt(store, 550);

    expect(store.getState().learn.exam).toMatchObject({ accuracy: 100, passed: false });
    expect(englishOf(store).finished).toBe(false);
  });
});

// the one way a level goes down, and only ever at the visitor's asking
describe('starting a course over', () => {
  const everything = () => EN.order.map(character => ({
    character, typed: MASTERY_SAMPLES, mistakes: 0, accuracy: 1, timed: 20, ms: 400, mastery: 100,
  }));

  const finishedStore = () => {
    const store = makeStore();

    init(store);
    learnActions(store).setCourseProgress('english', {
      level: EN.maxLevel, letters: everything(), finished: true,
    });
    learnActions(store).setCourseProgress('russian', {
      level: 3, letters: [], finished: false,
    });
    learnActions(store).startNewLesson();

    return store;
  };

  beforeEach(() => anonymousState.clear());

  it('takes one course back to level 1 in the browser, and deals a lesson for it', async () => {
    const store = finishedStore();

    expect(await learnActions(store).processResetCourse('english')).toBe(true);

    expect(englishOf(store)).toStrictEqual({ level: 1, letters: [], finished: false });
    expect(store.getState().learn.progress.russian.level, 'the other courses wait').toBe(3);
    expect(store.getState().learn.lesson.rest.replace(/ /g, '').split(''))
      .toSatisfy((typed: string[]) => typed.every(character => unlockedAt(1).includes(character)));

    const stored = anonymousState.get() as { learn: { progress: Record<string, LearnProgress> } };

    expect(stored.learn.progress.english).toMatchObject({ level: 1, letters: [], finished: false });
  });

  it('asks the server for an account, and changes nothing when it refuses', async () => {
    const store = finishedStore();
    const asked: [string, RequestParams | undefined][] = [];

    store.setState({
      user: { ...store.getState().user, email: 'a@b.c' },
      fetchJSON: <T>(url: string, params?: RequestParams) => {
        asked.push([url, params]);

        return Promise.resolve({ data: undefined as T, ok: false, status: 500 });
      },
    });

    expect(await learnActions(store).processResetCourse('english')).toBe(false);

    expect(asked).toStrictEqual([['/api/learn/english', { method: 'DELETE' }]]);
    expect(englishOf(store).level, 'not applied ahead of the answer').toBe(EN.maxLevel);
    expect(englishOf(store).finished).toBe(true);
  });

  it('takes the server’s answer as the course when it agrees', async () => {
    const store = finishedStore();

    store.setState({
      user: { ...store.getState().user, email: 'a@b.c' },
      fetchJSON: <T>() => Promise.resolve({
        data: { level: 1, letters: [], finished: false } as T, ok: true, status: 200,
      }),
    });

    expect(await learnActions(store).processResetCourse('english')).toBe(true);
    expect(englishOf(store)).toStrictEqual({ level: 1, letters: [], finished: false });
    expect(store.getState().learn.lesson.kind, 'the exam is not dealt at level 1').not.toBe('exam');
  });
});

// the layout decides which keys exist and which language a run is spelled in, so every run in
// progress is stale the moment it changes. this is the invariant nothing else holds: it was
// three calls in a component, and practice was added without being added to them
describe('changing the layout', () => {
  it('replaces the lesson and drops the passage, so neither is left in the old language', () => {
    const store = makeStore();

    init(store);
    practiceActions(store).startPassage({ id: 7, content: 'hello' });
    practiceActions(store).typeCharacter('h');

    changeKeyboard(store, 'russian');

    const { user, practice, learn } = store.getState();

    expect(user.keyboard).toBe('russian');
    expect(practice, 'the english passage is gone rather than left untypeable')
      .toMatchObject({ id: null, typed: '', rest: '' });
    expect(learn.lesson.rest, 'and the lesson is russian').not.toBe('');
    expect([...learn.lesson.rest].every(character => (
      character === ' ' || lettersForLevel(1, 'russian').includes(character)
    )), learn.lesson.rest).toBe(true);
  });

  it('draws the keys of the layout it was handed', () => {
    const store = makeStore();

    init(store);
    changeKeyboard(store, 'russian');

    expect(store.getState().main.keys.some(({ key }) => key === 'ф')).toBe(true);
  });

  // each language is a course of its own, with its own letter order and its own marks
  it('switches courses, and leaves the one it left where it was', () => {
    const store = makeStore();

    init(store);
    changeKeyboard(store, 'russian');

    learnActions(store).processFinishLesson(lettersForLevel(1, 'russian').map(character => ({
      character, typed: MASTERY_SAMPLES, mistakes: 0,
    })));

    const { progress } = store.getState().learn;

    expect(progress.russian.level, 'the russian course moved on').toBeGreaterThan(1);
    expect(progress.english, 'the english one did not')
      .toStrictEqual({ level: 1, letters: [], finished: false });

    const stored = anonymousState.get() as { learn: { progress: Record<string, LearnProgress> } };

    expect(stored.learn.progress.russian.level, 'and the cookie keeps both')
      .toBe(progress.russian.level);

    changeKeyboard(store, 'english');

    expect([...store.getState().learn.lesson.rest].every(character => (
      character === ' ' || unlockedAt(1).includes(character)
    )), 'back on english, the lesson is english’s first level again').toBe(true);
  });
});

describe('the russian course', () => {
  const words = (level: number) => wordsForLetters('russian', lettersForLevel(level, 'russian'));

  it('has words to type at every level', () => {
    _.range(1, COURSES.russian.maxLevel + 1).forEach(level => {
      expect(words(level).length, `level ${level}`).toBeGreaterThanOrEqual(10);
    });
  });

  it('keeps ё for its own level, and the hyphenated words for the hyphen’s', () => {
    const { alphabetLevel, order } = COURSES.russian;
    const hyphenLevel = order.indexOf('-') - INITIAL_LETTERS + 2;

    expect(words(alphabetLevel - 1).some(word => word.includes('ё'))).toBe(false);
    expect(words(alphabetLevel)).toContain('ещё');
    expect(words(hyphenLevel - 1).some(word => word.includes('-'))).toBe(false);
    expect(words(hyphenLevel)).toContain('кто-то');
  });

  // russian sets a comma before nearly every clause, about two for every full stop
  it('dresses its words in commas about twice as often as in full stops', () => {
    const letters = COURSES.russian.order;
    const mastery = letters.map(character => ({
      character, typed: 200, mistakes: 0, accuracy: 1, timed: 0, ms: 0, mastery: 100,
    }));

    const text = _.times(100, () => generateLearnLesson({
      kind: 'words', language: 'russian', keys: keysOf('russian'), letters, mastery, maxChars: 315,
    })).join(' ');

    const count = (mark: string) => text.split(mark).length - 1;

    expect(count(',') / count('.')).toBeGreaterThan(1.5);
    expect(count(',') / count('.')).toBeLessThan(2.5);
  });
});

describe('the german course', () => {
  const words = (level: number) => wordsForLetters('german', lettersForLevel(level, 'german'));
  const levelOf = (unit: string) => COURSES.german.order.indexOf(unit) - INITIAL_LETTERS + 2;

  it('has words to type at every level', () => {
    _.range(1, COURSES.german.maxLevel + 1).forEach(level => {
      expect(words(level).length, `level ${level}`).toBeGreaterThanOrEqual(10);
    });
  });

  // a noun in lowercase is a word spelled wrong, so the nouns wait for Shift rather than being
  // drilled wrong until then
  it('keeps the nouns for Shift’s level, ß for its own, and the hyphenated words for the hyphen’s', () => {
    expect(words(levelOf(CAPITALS) - 1).some(word => /\p{Lu}/u.test(word))).toBe(false);
    expect(words(levelOf(CAPITALS))).toContain('Haus');
    expect(words(levelOf('ß') - 1).some(word => word.includes('ß'))).toBe(false);
    expect(words(levelOf('ß'))).toContain('groß');
    expect(words(levelOf('-') - 1).some(word => word.includes('-'))).toBe(false);
    expect(words(levelOf('-'))).toContain('E-Mail');
  });

  // a capital inside a german sentence says the word is a noun, so one put on a verb would drill a
  // misspelling — and Shift's half of the words, while it is the focus, is the nouns
  it('capitalises a word only to start a sentence or because it is a noun', () => {
    const level = levelOf(CAPITALS);
    const letters = lettersForLevel(level, 'german');
    const mastery = letters.map(character => ({
      character, typed: 200, mistakes: 0, accuracy: 1, timed: 0, ms: 0,
      mastery: character === CAPITALS ? 10 : 100,
    }));
    const nouns = new Set(words(level).filter(word => /^\p{Lu}/u.test(word)));

    const lessons = _.times(50, () => generateLearnLesson({
      kind: 'words', language: 'german', keys: keysOf('german'), letters, mastery, maxChars: 315,
    }).trim().split(/\s+/));

    lessons.forEach(lesson => lesson.forEach((word, i) => {
      if (/^\p{Lu}/u.test(word) && i > 0 && !/[.?]$/.test(lesson[i - 1])) {
        expect(nouns, word).toContain(word.replace(/[.,?]$/, ''));
      }
    }));

    const placed = lessons.flat();

    expect(placed.filter(word => nouns.has(word.replace(/[.,?]$/, ''))).length / placed.length)
      .toBeGreaterThan(0.35);
  });

  // more commas than full stops, though not russian's two for one
  it('dresses its words in commas half as often again as in full stops', () => {
    const letters = COURSES.german.order;
    const mastery = letters.map(character => ({
      character, typed: 200, mistakes: 0, accuracy: 1, timed: 0, ms: 0, mastery: 100,
    }));

    const text = _.times(100, () => generateLearnLesson({
      kind: 'words', language: 'german', keys: keysOf('german'), letters, mastery, maxChars: 315,
    })).join(' ');

    const count = (mark: string) => text.split(mark).length - 1;

    expect(count(',') / count('.')).toBeGreaterThan(1.2);
    expect(count(',') / count('.')).toBeLessThan(1.8);
  });
});

// the clock is the session's identity as much as its start: `started_at` is what the upsert
// keys on, so a run filed without one is filed nowhere, and two runs filed under a key that
// moved between them are filed twice
describe('the session clock', () => {
  it('is kept by the first keystroke of a run and by no later one', () => {
    const store = makeStore();

    store.getState().setStartTypingTime(1_000);
    store.getState().setStartTypingTime(9_000);

    expect(store.getState().main.sessionStatistic.start).toBe(1_000);
  });

  // the practice mode zeroes on every passage, and the latch used to sit in useTypingLoop —
  // one per *mount*, where the page mounts once and runs many passages through it. so every
  // passage after the first had no start, and sessionFrom answers null for one of those:
  // the run was silently never written
  it('starts again for a run that zeroed the one before it', () => {
    const store = makeStore();

    store.getState().setStartTypingTime(1_000);
    practiceActions(store).startPassage({ id: 7, content: 'hi' });
    store.getState().setStartTypingTime(5_000);

    expect(store.getState().main.sessionStatistic.start, 'the second passage has its own')
      .toBe(5_000);
  });

  // `discountAwayTime` pushes `start` forward past every pause over five seconds, and a pause
  // between two lessons is one — so a sitting left un-zeroed inserted a second row under the
  // moved key, carrying the first lesson's presses over again
  it('gives each finished lesson its own row rather than a moved key', () => {
    const store = makeStore();
    const bodies = postedBodies(store);

    store.setState({ user: { ...store.getState().user, email: 'a@b.c' } });
    init(store);
    dealWords(store);

    store.getState().setStartTypingTime(1_000);
    store.getState().addTouch('e', 'e');
    learnActions(store).processFinishLesson([{ character: 'e', typed: 1, mistakes: 0 }]);

    expect(store.getState().main.sessionStatistic.start, 'the next lesson starts its own clock')
      .toBeUndefined();
    expect(store.getState().main.sessionStatistic.presses, 'and carries none of this one over')
      .toStrictEqual([]);
    expect(bodies.some(body => _.isMatch(body as object, { mode: 'learn' })), 'it was written')
      .toBe(true);
  });
});

describe('what a filed run spans', () => {
  // the two discounts both measure a pause when the visitor comes back to it — `MAX_PRESS_MS`
  // on the next keystroke, the focus rule on the focus returning — and a race is the one mode
  // that files a run without them: the deadline the first finisher arms ends it for everybody
  // still going. so a racer who stopped dead had the whole wait charged to their typing, which
  // on a passage of a hundred-odd characters nearly halved the speed the row was worth
  it('ends at the last keystroke rather than at the moment it was filed', () => {
    const store = makeStore();
    const bodies = postedBodies(store);

    store.setState({ user: { ...store.getState().user, email: 'a@b.c' } });

    vi.useFakeTimers();

    try {
      vi.setSystemTime(1_000);

      store.getState().setStartTypingTime(1_000);
      store.getState().addTouch('e', 'e');

      // and then they stop, and the race is called on them half a minute later
      vi.setSystemTime(31_000);

      store.getState().processAddStatistic({ mode: 'race', textId: 7 });
    }
    finally {
      vi.useRealTimers();
    }

    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toMatchObject({ mode: 'race', start: 1_000, end: 1_000 });
  });

  it('is not filed at all when nothing was typed into it', () => {
    const store = makeStore();
    const bodies = postedBodies(store);

    store.setState({ user: { ...store.getState().user, email: 'a@b.c' } });

    store.getState().processAddStatistic({ mode: 'race', textId: 7 });

    expect(bodies).toStrictEqual([]);
  });
});

describe('the practice mode', () => {
  it('begins a run at the start of the text and zeroes what came before', () => {
    const store = makeStore();

    store.getState().addTouch('a', 'a');
    practiceActions(store).startPassage({ id: 7, content: 'hello' });

    const state = store.getState();

    expect(state.practice).toMatchObject({ id: 7, typed: '', rest: 'hello' });
    expect(state.practice.run, 'and it is measured from its own first keystroke')
      .toStrictEqual({ startedAt: null, typed: 0, mistakes: 0 });
    expect(state.main.sessionStatistic.presses, 'the previous run does not follow this one in')
      .toStrictEqual([]);
  });

  it('advances on a hit and stays put on a miss', () => {
    const store = makeStore();

    init(store);
    practiceActions(store).startPassage({ id: 7, content: 'hello' });

    practiceActions(store).typeCharacter('h');
    expect(store.getState().practice).toMatchObject({ id: 7, typed: 'h', rest: 'ello' });

    practiceActions(store).typeCharacter('x');
    expect(store.getState().practice, 'a miss moves the caret nowhere')
      .toMatchObject({ id: 7, typed: 'h', rest: 'ello' });
  });

  it('charges a typo to the character the text asked for', () => {
    const store = makeStore();

    init(store);
    practiceActions(store).startPassage({ id: 7, content: 'hello' });

    practiceActions(store).typeCharacter('j');

    const { presses, confusions } = store.getState().main.sessionStatistic;

    expect(presses, 'h was missed; j is not the one to blame').toStrictEqual([
      {
        character: 'h', typos: 1, totalMs: 0, untimed: 1,
      },
    ]);
    expect(confusions).toStrictEqual([{ expected: 'h', actual: 'j', count: 1 }]);
  });

  it('keeps every finished passage in the history the tiles read out', () => {
    vi.useFakeTimers();

    try {
      const store = makeStore();

      init(store);

      const typeWholePassage = (content: string) => {
        practiceActions(store).startPassage({ id: 7, content });

        content.split('').forEach(character => {
          vi.advanceTimersByTime(200);

          practiceActions(store).typeCharacter(character);
        });
      };

      typeWholePassage('hello');

      const first = store.getState().practice;

      expect(first.history).toHaveLength(1);
      expect(first.history[0].accuracy, 'typed clean').toBe(100);
      expect(first.history[0].wpm).toBeGreaterThan(0);
      expect(first.passages).toBe(1);

      // the next passage arriving is a patch rather than a reset, which is what leaves the
      // reading on screen while it is being typed
      typeWholePassage('again');

      const second = store.getState().practice;

      expect(second.history, 'the next passage is added after it').toHaveLength(2);
      expect(second.history[0]).toStrictEqual(first.history[0]);
      expect(second.passages).toBe(2);
    }
    finally {
      vi.useRealTimers();
    }
  });

  // the run is the unit of work, and its end is the only thing that writes a session. it used
  // to be written on every keystroke past the tenth second, throttled to one request per two.
  //
  // the server is the only place a session goes now, so the store has to be signed in for there
  // to be anything to watch — an anonymous visitor's run is counted and then dropped
  it('writes the session when the run ends and not before', () => {
    const store = makeStore();
    const posted = postedBodies(store);

    init(store);
    practiceActions(store).startPassage({ id: 7, content: 'hi' });

    // after startPassage, which zeroes the clock along with everything else
    store.getState().setStartTypingTime(1_000);
    store.getState().setUserState({ email: 'a@b.c' });

    practiceActions(store).typeCharacter('h');
    expect(posted, 'nothing saved mid-run').toStrictEqual([]);

    practiceActions(store).typeCharacter('i');

    expect(posted).toMatchObject([{ mode: 'practice', textId: 7, start: 1_000 }]);
  });

  it('scores nothing once the run is over and the next text has not arrived', () => {
    const store = makeStore();

    init(store);
    practiceActions(store).startPassage({ id: 7, content: 'h' });
    store.getState().setStartTypingTime(1_000);

    practiceActions(store).typeCharacter('h');
    practiceActions(store).typeCharacter('x');

    expect(store.getState().main.sessionStatistic.presses, 'one keystroke, not two')
      .toHaveLength(1);
  });
});

// a keystroke is only typing while the surface has focus, so time it did not have any is not
// time to charge anybody for. three different readers subtract two timestamps to get a duration,
// and pushing the earlier one forward is what keeps all three of them plain subtraction
describe('time the surface was not listening', () => {
  // the core moves the session's clock and the mode moves its own run, so what the two halves
  // add up to is the mode's away handler — which is what useTypingLoop is handed
  it('pushes the session, the run and the last keystroke forward together', () => {
    const store = makeStore();

    init(store);
    practiceActions(store).startPassage({ id: 7, content: 'hi' });
    store.getState().setStartTypingTime(1_000);
    practiceActions(store).typeCharacter('h');

    const { lastAt } = store.getState().main.sessionStatistic;
    const { startedAt } = store.getState().practice.run;

    practiceActions(store).discountAway(30_000);

    const { main, practice } = store.getState();

    expect(main.sessionStatistic.start, 'what /statistic divides by').toBe(31_000);
    expect(main.sessionStatistic.lastAt, 'what the next keystroke is timed from')
      .toBe(lastAt! + 30_000);
    expect(practice.run.startedAt, 'the speed of this passage').toBe(startedAt! + 30_000);
  });

  // the other half of the same rule, and the half the browser has no event for: nobody blurs
  // anything by walking away from an open lesson, so the pause between two keystrokes is the
  // only evidence there is. what is past the ceiling comes off the clocks like a blur would
  it('takes a pause past the ceiling off the clocks, not only off the key', () => {
    vi.useFakeTimers();

    try {
      const store = makeStore();

      init(store);
      practiceActions(store).startPassage({ id: 7, content: 'hi' });
      store.getState().setStartTypingTime(Date.now());
      practiceActions(store).typeCharacter('h');

      const { start } = store.getState().main.sessionStatistic;
      const { startedAt } = store.getState().practice.run;

      // five of the sixty-five seconds are a keystroke; the other sixty are nobody typing
      vi.advanceTimersByTime(65_000);
      practiceActions(store).typeCharacter('i');

      expect(store.getState().main.sessionStatistic.start, 'the session').toBe(start! + 60_000);
      expect(store.getState().practice.run.startedAt, 'the passage').toBe(startedAt! + 60_000);
    }
    finally {
      vi.useRealTimers();
    }
  });

  it('leaves a run nobody has started alone', () => {
    const store = makeStore();

    init(store);
    practiceActions(store).startPassage({ id: 7, content: 'hi' });

    practiceActions(store).discountAway(30_000);

    expect(store.getState().practice.run.startedAt).toBeNull();
  });

  // the other side of that split, and the reason it exists: the core no longer reaches into
  // every mode on every blur, so a run only moves when the mode running it says so
  it('moves the session clock on its own without touching a mode run', () => {
    const store = makeStore();

    init(store);
    practiceActions(store).startPassage({ id: 7, content: 'hi' });
    store.getState().setStartTypingTime(1_000);
    practiceActions(store).typeCharacter('h');

    const { startedAt } = store.getState().practice.run;

    store.getState().discountAwayTime(30_000);

    expect(store.getState().main.sessionStatistic.start, 'the session').toBe(31_000);
    expect(store.getState().practice.run.startedAt, 'the passage belongs to the mode')
      .toBe(startedAt);
  });
});

// a page left mid-run takes the surface with it, and with that the only thing that knew how long
// the visitor was away: half a lesson, a look at /help and the other half read as one slow run
describe('a run its page was left in the middle of', () => {
  it('starts the same lesson over', () => {
    const store = makeStore();

    init(store);
    learnActions(store).setCurrentLesson({ kind: 'words', note: null, text: 'ate tea' });
    learnActions(store).typeCharacter('a');
    learnActions(store).typeCharacter('x');
    learnActions(store).startLessonOver();

    const { lesson, run, tally } = store.getState().learn;

    expect(lesson).toMatchObject({ kind: 'words', typed: '', rest: 'ate tea' });
    expect(run).toStrictEqual({ startedAt: null, typed: 0, mistakes: 0 });
    expect(tally, 'the half that was typed is typed again').toStrictEqual([]);
  });

  it('starts the same passage over', () => {
    const store = makeStore();

    init(store);
    practiceActions(store).startPassage({ id: 7, content: 'hello' });
    practiceActions(store).typeCharacter('h');
    practiceActions(store).startPassageOver();

    expect(store.getState().practice).toMatchObject({
      id: 7, typed: '', rest: 'hello', run: { startedAt: null, typed: 0, mistakes: 0 },
    });
  });

  it('leaves a finished passage finished', () => {
    const store = makeStore();

    init(store);
    practiceActions(store).startPassage({ id: 7, content: 'h' });
    practiceActions(store).typeCharacter('h');
    practiceActions(store).startPassageOver();

    expect(store.getState().practice).toMatchObject({ id: 7, typed: 'h', rest: '' });
  });
});

// what seeds every store: hydrateStore merges the defaults with an anonymous visitor's cookie
// before serialising, and setUserState merges the same way on the way in
describe('mergeState', () => {
  // the rule immutable's mergeDeep did not have. `learn.letters` arrives whole — from the
  // server or the cookie — and merging it element-wise is exactly the corruption this prevents
  it('replaces arrays rather than merging them index-wise', () => {
    const merged = mergeState(
      { learn: { level: 1, letters: [{ character: 'e' }, { character: 't' }] } },
      { learn: { level: 3, letters: [{ character: 'a' }] } },
    );

    expect(merged).toStrictEqual({ learn: { level: 3, letters: [{ character: 'a' }] } });
  });
});

describe('the user slice', () => {
  it('merges nested objects and leaves siblings alone', () => {
    const store = makeStore();

    store.getState().setUserState({ metronome: { interval: 900 } });

    expect(store.getState().user.metronome)
      .toStrictEqual({ on: false, interval: 900, volume: 100 });
    expect(store.getState().user.keyboard).toBe('english');
  });

  it('reloads the keys when the keyboard changes', () => {
    const store = makeStore();

    init(store);

    const before = store.getState().main.keys;

    store.getState().processSetUserSettings({ keyboard: 'russian' });
    store.getState().getKeysFromKeyboard();

    const after = store.getState().main.keys;

    expect(after).not.toBe(before);
    expect(after.some(key => /[а-я]/i.test(key.key)), 'russian keys loaded').toBe(true);
  });

  it('resets every slice when the app data is cleared', () => {
    const store = makeStore();

    init(store);
    store.getState().setUserState({ line: { whitespace: false } });
    store.getState().setUserState({ email: 'a@b.c' });
    createRaceActions(store).setRace('abc');
    store.getState().addTouch('a', 'a');

    clearAppData(store);

    const state = store.getState();

    expect(state.user.email).toBeNull();
    expect(state.user.line.whitespace).toBe(true);
    expect(state.main.sessionStatistic.presses).toStrictEqual([]);
    // a fresh id rather than none: the race socket refuses a visitor who carries neither one
    // nor a session
    expect(state.fetch.anonymousToken).toMatch(/^[0-9a-f]{16}$/);
    expect(state.practice, 'the run in progress goes with everything else')
      .toStrictEqual(defaults.practice);
  });
});

describe('subscriptions', () => {
  it('fires once per action and sees the new state', () => {
    const store = makeStore();
    const seen: boolean[] = [];

    const unsubscribe = store.subscribe((state: Store) => seen.push(state.user.line.whitespace));

    store.getState().setUserState({ line: { whitespace: false } });
    store.getState().setUserState({ line: { whitespace: true } });

    unsubscribe();

    store.getState().setUserState({ line: { whitespace: false } });

    expect(seen, 'two notifications, none after unsubscribing').toStrictEqual([false, true]);
  });

  it('keeps an untouched slice by reference when another changes', () => {
    const store = makeStore();

    init(store);

    const { practice, learn } = store.getState();

    store.getState().setUserState({ line: { whitespace: false } });

    expect(store.getState().practice).toBe(practice);
    expect(store.getState().learn).toBe(learn);
  });
});

// processAction is the fork between the two ways state is persisted, and it does nothing at
// all when import.meta.env.SSR — which is true under a node environment, so these ran without
// executing anything they claimed to cover until vitest.config.mts grew a jsdom project. the
// first assertion is what pins that: it fails, rather than silently passing, if this file is
// ever moved back to an ssr transform.
describe('persisting an anonymous visitor', () => {
  beforeEach(() => {
    anonymousState.clear();

    vi.unstubAllGlobals();
  });

  it('runs the client half of processAction at all', () => {
    expect(import.meta.env.SSR, 'these tests need a browser transform').toBe(false);
  });

  it('writes a setting to the cookie and nothing to the server', () => {
    const store = makeStore();

    store.getState().processSetUserSettings({ keyboard: 'russian' });

    expect(document.cookie, 'the compressed cookie is set').toContain(`${ANONYMOUS_STATE}=`);
    expect(anonymousState.get()).toStrictEqual({ user: { keyboard: 'russian' } });
  });

  // the one thing that is not persisted either way. a session used to go to localStorage and be
  // summed by the browser on /statistic; that page is behind an account now, so keeping the copy
  // would be collecting typing nobody is ever going to be shown
  it('keeps a typed session nowhere at all', () => {
    const store = makeStore();
    const posted = postedBodies(store);

    store.getState().setStartTypingTime(1_000);
    store.getState().addTouch('a', 'a');

    store.getState().processAddStatistic({ mode: 'practice' });

    expect(posted, 'nothing sent without an account').toStrictEqual([]);
    expect(anonymousState.get(), 'and nothing kept in the browser either').toStrictEqual({});
    expect(window.localStorage.length).toBe(0);
  });

  it('keeps learn progress in the browser, and only the progress and the advice’s count', () => {
    const store = makeStore();

    init(store);
    learnActions(store).processFinishLesson([{ character: 'e', typed: 8, mistakes: 1 }]);

    const stored = anonymousState.get() as { learn: { progress: Record<string, LearnProgress> } };

    // the lesson being typed and the tally behind it are the run in progress, and a run does
    // not survive the page. what has to outlive it is the level and the scores, in every course —
    // and where the advice had got to, which the render would otherwise guess from the scores
    expect(Object.keys(stored.learn).sort()).toStrictEqual(['progress', 'tip']);
    expect(Object.keys(stored.learn.progress).sort()).toStrictEqual(['english', 'german', 'russian']);
    expect(stored.learn.progress.english.level).toBe(1);
    expect(stored.learn.progress.english.letters)
      .toMatchObject([{ character: 'e', typed: 8, mistakes: 1 }]);
    expect(stored.learn.progress.russian)
      .toStrictEqual({ level: 1, letters: [], finished: false });
  });

  // a render reads the cookie and not local storage, so the page arrives with the levels and no
  // scores, and the browser puts them back once it has hydrated
  it('puts the letter scores back once the page is the browser’s', () => {
    const letter = { character: 'e', typed: 40, mistakes: 2, accuracy: 0.95, mastery: 38 };

    anonymousState.set({
      learn: { progress: { english: { level: 2, letters: [letter], finished: false } } },
    });

    const store = makeStore();

    learnActions(store).setCourseProgress('english', { level: 2, letters: [], finished: false });
    restoreLetters(store);

    const { english, russian } = store.getState().learn.progress;

    expect(english.level).toBe(2);
    expect(english.letters).toMatchObject([_.omit(letter, 'mastery')]);
    expect(russian, 'a course the browser kept nothing for is left as it was')
      .toStrictEqual({ level: 1, letters: [], finished: false });
  });

  // scores saved under older rules, which the current ones read as enough to open a letter: the
  // page was drawn and dealt at the cookie's level, so the letter has to wait for a lesson to end,
  // or its card comes up as the page loads and no lesson is ever built around it
  it('opens a letter the scores now allow with the next lesson, not as the page loads', () => {
    const scores = unlockedAt(1).slice(WEAK_ALLOWED).map(character => ({
      character, typed: MASTERY_SAMPLES, mistakes: 0, accuracy: 1, mastery: MASTERY_THRESHOLD - 1,
    }));

    anonymousState.set({
      learn: { progress: { english: { level: 1, letters: scores, finished: false } } },
    });

    const store = makeStore();

    learnActions(store).setCourseProgress('english', { level: 1, letters: [], finished: false });
    init(store);
    restoreLetters(store);

    expect(englishOf(store).level, 'still the level the page was drawn at').toBe(1);
    expect(masteryOf(englishOf(store).letters, unlockedAt(1)[WEAK_ALLOWED]), 'though rescored')
      .toBeGreaterThanOrEqual(MASTERY_THRESHOLD);

    learnActions(store).processFinishLesson([
      { character: unlockedAt(1)[0], typed: 1, mistakes: 0 },
    ]);

    const opened = nextLetter(1, 'english')!;
    const { lesson } = store.getState().learn;

    expect(englishOf(store).level).toBe(2);
    expect(lesson.kind, 'and the next lesson is built around it').toBe('combinations');
    expect(lesson.rest.split(' ').every(join => join.includes(opened))).toBe(true);
  });

  // a signed-in visitor's scores are the account's, and a copy left from before the sign-in is
  // offered to the account rather than read: the server decides what of it the account takes
  describe('what the browser kept, once there is an account', () => {
    const answer = (status: number, body: unknown = { carried: true }) => vi.fn(() => (
      Promise.resolve(new Response(JSON.stringify(body), {
        status, headers: { 'content-type': 'application/json' },
      }))
    ));

    const signedIn = () => {
      const store = makeStore();

      store.getState().setUserState({ email: 'someone@example.com' });

      return store;
    };

    const letter = { character: 'e', typed: 40, mistakes: 2, accuracy: 0.95, mastery: 38 };

    const keep = () => anonymousState.set({
      user: { theme: 'dark' },
      learn: { progress: { english: { level: 2, letters: [letter], finished: false } } },
    });

    it('offers it to the account, and lets it go once the account has answered', async () => {
      keep();

      const fetchMock = answer(200);

      vi.stubGlobal('fetch', fetchMock);

      await expect(carryOver(signedIn())).resolves.toBe(true);

      const [url, init] = (fetchMock.mock.calls as unknown as [string, RequestInit][])[0];
      const body = JSON.parse(init.body as string);

      expect(url).toBe('/api/user/carry');
      expect(body.learn.progress.english).toMatchObject({
        level: 2, letters: [_.omit(letter, 'mastery')],
      });
      expect(body.user, 'and the layout it was typed on, which the cookie leaves out')
        .toStrictEqual({ keyboard: 'english', theme: 'dark' });

      expect(anonymousState.get()).toStrictEqual({});
      expect(window.localStorage.getItem(LETTERS)).toBeNull();
    });

    it('lets go of a copy the account refused, since sending it again changes nothing', async () => {
      keep();
      vi.stubGlobal('fetch', answer(400, { message: 'no' }));

      await expect(carryOver(signedIn())).resolves.toBe(false);
      expect(anonymousState.get()).toStrictEqual({});
    });

    it('keeps the copy when no answer came, for the next page to offer again', async () => {
      keep();
      vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))));

      await expect(carryOver(signedIn())).resolves.toBe(false);
      expect(anonymousState.get()).toMatchObject({
        learn: { progress: { english: { level: 2 } } },
      });
    });

    it('asks nothing when nothing is kept, and clears scores left without levels', async () => {
      window.localStorage.setItem(LETTERS, JSON.stringify({ english: [letter] }));

      const fetchMock = answer(200);

      vi.stubGlobal('fetch', fetchMock);

      await expect(carryOver(signedIn())).resolves.toBe(false);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(window.localStorage.getItem(LETTERS)).toBeNull();
    });
  });

  it('sends a finished lesson to the server instead, for a signed-in visitor', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response(
      JSON.stringify({ level: 3, letters: [{ character: 'e', typed: 40, mistakes: 0, accuracy: 1, mastery: 100 }] }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    )));

    vi.stubGlobal('fetch', fetchMock);

    const store = makeStore();

    init(store);
    store.getState().setUserState({ email: 'someone@example.com' });

    await learnActions(store).processFinishLesson([{ character: 'e', typed: 8, mistakes: 1 }]);

    // two requests: the session and the lesson. the tally is what goes up, never a score
    const calls = fetchMock.mock.calls as unknown as [string, RequestInit][];
    const learnCall = calls.find(([url]) => url === '/api/learn')!;

    expect(JSON.parse(learnCall[1].body as string)).toStrictEqual({
      language: 'english',
      exam: false,
      letters: [{ character: 'e', typed: 8, mistakes: 1 }],
    });

    // and the server's answer replaces what the browser worked out for itself, in that course
    expect(englishOf(store).level).toBe(3);
    expect(englishOf(store).letters[0].mastery).toBe(100);
    expect(store.getState().learn.progress.russian.level).toBe(1);
  });

  // a session that expired mid-lesson: the 401 wipes everything the visitor held, and the app
  // has to come back up on the layout it was reset to rather than on an empty board
  it('loads the keys and a lesson again after a lost session', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 401 }))));

    const store = makeStore();

    init(store);
    store.getState().setUserState({ email: 'someone@example.com' });

    await store.getState().fetchJSON('/api/learn');

    const state = store.getState();

    expect(state.user.email, 'signed out').toBeNull();
    expect(state.main.keys.length, 'the board has its keys').toBeGreaterThan(20);
    expect(state.learn.lesson.rest, 'and there is a lesson to type').not.toBe('');
    expect(state.main.globalMessage, 'and the visitor is told').toMatchObject({
      text: expect.stringContaining('signed out'),
    });
  });

  it('sends a setting to the server instead, for a signed-in visitor', async () => {
    // stubbed because the saves are relative urls: the browser resolves those against its own
    // origin and node's fetch — which is what jsdom leaves in place — rejects them outright
    const fetchMock = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));

    vi.stubGlobal('fetch', fetchMock);

    const store = makeStore();

    // the fork is `user.email`, and a store that has one takes the server branch
    store.getState().setUserState({ email: 'someone@example.com' });

    await store.getState().processSetUserSettings({ keyboard: 'russian' });

    expect(anonymousState.get(), 'nothing kept in the browser').toStrictEqual({});

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, params] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];

    expect(url).toBe('/api/user');
    expect(params.method).toBe('PATCH');
    expect(JSON.parse(params.body as string)).toStrictEqual({ keyboard: 'russian' });
  });

  it('sends every setting changed inside the throttle, not just the last', () => {
    vi.useFakeTimers();

    try {
      const fetchMock = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));

      vi.stubGlobal('fetch', fetchMock);

      const store = makeStore();

      store.getState().setUserState({ email: 'someone@example.com' });

      store.getState().processSetUserSettings({ theme: 'dark' });
      store.getState().processSetUserSettings({ keypad: { sound: true } });
      store.getState().processSetUserSettings({ line: { caret: 'block' } });

      vi.advanceTimersByTime(1000);

      const bodies = fetchMock.mock.calls
        .map(call => JSON.parse((call as unknown as [string, RequestInit])[1].body as string));

      expect(bodies).toStrictEqual([
        { theme: 'dark' },
        { keypad: { sound: true }, line: { caret: 'block' } },
      ]);
    }
    finally {
      vi.useRealTimers();
    }
  });
});

// JSON drops a key whose value is undefined rather than keeping it, so the round-trip is
// compared against the payload with those stripped. two of them are deliberate:
// race.active and sessionStatistic.start
function withoutUndefined(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(withoutUndefined);
  }

  if (value && value.constructor === Object) {
    return Object.fromEntries(Object.entries(value)
      .filter(([, item]) => item !== undefined)
      .map(([key, item]) => [key, withoutUndefined(item)]));
  }

  return value;
}
