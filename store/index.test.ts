// drives the store's actions — the layer SSR never reaches and the browser is otherwise
// the only way to. no network is touched: every action that persists goes through
// processAction, which only calls the server for a signed-in visitor, and these stores
// have no email
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { defaults, defaultsWhichCanBeOverwrittenByLS } from 'constants/defaultState';
import type { Session } from 'constants/defaultState';
import { mergeState, tempCookie, tempLocalStorage } from 'utils';

import { createAppStore, serialize } from './index';
import type { AppStore, Store } from './types';

// the same seed a first-time visitor gets
const makeStore = (): AppStore => createAppStore(
  mergeState({}, defaults, defaultsWhichCanBeOverwrittenByLS),
);

const session = (start: number, end: number): Session => ({
  start,
  end,
  mode: 'syllable',
  keyboard: 'english',
  presses: [],
  confusions: [],
});

// `letters` is null until something fills it, and every test here runs after the seed that does
const lettersOf = (store: AppStore): string[] => (
  store.getState().syllable.free.options.letters!
);

describe('store construction', () => {
  it('gives every slice its data', () => {
    const store = makeStore();
    const state = store.getState();

    expect(Object.keys(serialize(store)).sort()).toStrictEqual(
      ['fetch', 'main', 'practice', 'race', 'syllable', 'user'],
    );

    expect(state.user.keyboard).toBe('english');
    expect(state.syllable.mode).toBe('fingers');
    expect(state.practice.id, 'no run until one is begun').toBeNull();
    expect(state.fetch.anonymousToken).toBeNull();
    expect(state.main.keys.length).toBeGreaterThan(20);
  });

  it('serializes the data and none of the actions', () => {
    const store = makeStore();

    store.getState().init();

    const payload = serialize(store);

    expect(Object.values(payload).every(slice => (
      Object.values(slice).every(value => typeof value !== 'function')
    )), 'no functions in the payload').toBe(true);

    // a Set, a Map or a Date would survive a value comparison as {} or a string, so the
    // shape is checked too — those are exactly what convertListsToSets existed to repair
    expect(JSON.parse(JSON.stringify(payload)), 'round-trips as json')
      .toStrictEqual(withoutUndefined(payload));

    expect(Array.isArray(payload.main.pressedKeys)).toBe(true);
    expect(Array.isArray(payload.syllable.free.options.letters)).toBe(true);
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

    a.getState().setHiddenChars(false);

    expect(a.getState().user.hiddenChars).toBe(false);
    expect(b.getState().user.hiddenChars).toBe(true);
  });

  it('never aliases constants/defaultState', () => {
    const state = makeStore().getState();

    expect(state.user).not.toBe(defaults.user);
    expect(state.user.metronome).not.toBe(defaults.user.metronome);
    expect(state.practice).not.toBe(defaults.practice);
    expect(makeStore().getState().user.statistic)
      .not.toBe(defaultsWhichCanBeOverwrittenByLS.user.statistic);
  });
});

describe('the keypad', () => {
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

      // the first keystroke has nothing to be timed against and carries no time
      expect(presses).toStrictEqual([
        { character: 'a', hits: 2, typos: 1, totalMs: 250 },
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

  it('does not carry a zeroed session into the next one', () => {
    const store = makeStore();

    store.getState().addTouch('a', 'a');
    store.getState().zeroingStatic();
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

    store.getState().init();
    store.getState().typeChar('a', true);

    expect(store.getState().main.pressedKeys.length, 'pressed').toBeGreaterThan(0);
    expect(store.getState().main.pressedWrongKeys.length, 'pressed wrong').toBeGreaterThan(0);

    await new Promise(resolve => {
      setTimeout(resolve, 150);
    });

    expect(store.getState().main.pressedKeys).toStrictEqual([]);
    expect(store.getState().main.pressedWrongKeys).toStrictEqual([]);
  });
});

describe('the syllable mode', () => {
  it('loads the keyboard and generates a lesson on init', () => {
    const store = makeStore();

    store.getState().init();

    const state = store.getState();

    expect(state.main.keys.length, 'keys loaded').toBeGreaterThan(20);
    expect(state.syllable.lesson.rest.length, 'lesson generated').toBeGreaterThan(10);
    expect(state.syllable.lesson.typed).toBe('');
    expect(lettersOf(store).length, 'free letters seeded').toBeGreaterThan(5);
    expect(state.syllable.fingers.options.setSize, 'fingers set size seeded')
      .toBeGreaterThan(0);
    expect(state.syllable.fingers.example.length).toBeGreaterThan(10);
    expect(state.syllable.free.example.length).toBeGreaterThan(10);
  });

  it('advances the lesson and scores the touch', () => {
    const store = makeStore();

    store.getState().init();

    const first = store.getState().syllable.lesson.rest[0];

    store.getState().typeSyllableMode(first);

    const state = store.getState();

    expect(state.syllable.lesson.typed).toBe(first);
    expect(state.main.sessionStatistic.presses).toStrictEqual([
      { character: first, hits: 1, totalMs: 0 },
    ]);
  });

  it('scores a typo without advancing the lesson', () => {
    const store = makeStore();

    store.getState().init();

    const { rest } = store.getState().syllable.lesson;
    const wrong = rest[0] === 'q' ? 'w' : 'q';

    store.getState().typeSyllableMode(wrong);

    const state = store.getState();

    expect(state.syllable.lesson.typed).toBe('');
    expect(state.syllable.lesson.rest).toBe(rest);

    // charged to the character the lesson asked for, not to the one that was pressed
    expect(state.main.sessionStatistic.presses).toStrictEqual([
      { character: rest[0], typos: 1, totalMs: 0 },
    ]);
    expect(state.main.sessionStatistic.confusions).toStrictEqual([
      { expected: rest[0], actual: wrong, count: 1 },
    ]);
  });

  it('generates the next lesson when one is finished', () => {
    const store = makeStore();

    store.getState().init();

    const { rest } = store.getState().syllable.lesson;

    rest.split('').forEach(character => store.getState().typeSyllableMode(character));

    const { lesson } = store.getState().syllable;

    expect(lesson.typed, 'a fresh lesson, not the finished one').toBe('');
    expect(lesson.rest.length, 'a new lesson was generated').toBeGreaterThan(10);
  });

  it('adds, removes and sets free letters', () => {
    const store = makeStore();

    store.getState().updateFreeOptions({ letters: ['set', ['a', 'b', 'c']] });
    expect(lettersOf(store)).toStrictEqual(['a', 'b', 'c']);

    store.getState().updateFreeOptions({ letters: ['add', 'd'] });
    store.getState().updateFreeOptions({ letters: ['add', 'a'] });
    expect(lettersOf(store)).toStrictEqual(['a', 'b', 'c', 'd']);

    store.getState().updateFreeOptions({ letters: ['remove', 'b'] });
    expect(lettersOf(store)).toStrictEqual(['a', 'c', 'd']);
  });

  it('leaves the fingers branch alone when free options change', () => {
    const store = makeStore();
    const before = store.getState().syllable.fingers;

    store.getState().updateFreeOptions({ maxLettersInWord: 7 });

    expect(store.getState().syllable.fingers, 'untouched branch keeps its reference')
      .toBe(before);
    expect(store.getState().syllable.free.options.maxLettersInWord).toBe(7);
  });

  it('keeps the store shape and the api payload apart', () => {
    const store = makeStore();

    store.getState().init();
    store.getState().processSetSyllableSettings({ free: { options: { maxLettersInWord: 8 } } });

    const { free } = store.getState().syllable;

    expect(free.options.maxLettersInWord).toBe(8);
    expect(Object.keys(free).sort(), 'no payload keys leaked in')
      .toStrictEqual(['example', 'options']);
  });

  it('repoints the current lesson at the example of the mode switched to', () => {
    const store = makeStore();

    store.getState().init();
    store.getState().processSetSyllableSettings({ mode: 'free' });
    store.getState().setCurrentLessonFromCurrentMode();

    expect(store.getState().syllable.lesson.rest)
      .toBe(store.getState().syllable.free.example);
  });
});

describe('the practice mode', () => {
  it('begins a run at the start of the text and zeroes what came before', () => {
    const store = makeStore();

    store.getState().addTouch('a', 'a');
    store.getState().startPractice({ id: 7, content: 'hello' });

    const state = store.getState();

    expect(state.practice).toStrictEqual({ id: 7, typed: '', rest: 'hello' });
    expect(state.main.sessionStatistic.presses, 'the previous run does not follow this one in')
      .toStrictEqual([]);
  });

  it('advances on a hit and stays put on a miss', () => {
    const store = makeStore();

    store.getState().init();
    store.getState().startPractice({ id: 7, content: 'hello' });

    store.getState().typePracticeMode('h');
    expect(store.getState().practice).toStrictEqual({ id: 7, typed: 'h', rest: 'ello' });

    store.getState().typePracticeMode('x');
    expect(store.getState().practice, 'a miss moves the caret nowhere')
      .toStrictEqual({ id: 7, typed: 'h', rest: 'ello' });
  });

  it('charges a typo to the character the text asked for', () => {
    const store = makeStore();

    store.getState().init();
    store.getState().startPractice({ id: 7, content: 'hello' });

    store.getState().typePracticeMode('j');

    const { presses, confusions } = store.getState().main.sessionStatistic;

    expect(presses, 'h was missed; j is not the one to blame').toStrictEqual([
      { character: 'h', typos: 1, totalMs: 0 },
    ]);
    expect(confusions).toStrictEqual([{ expected: 'h', actual: 'j', count: 1 }]);
  });

  // the run is the unit of work, and its end is the only thing that writes a session. it used
  // to be written on every keystroke past the tenth second, throttled to one request per two
  it('writes the session when the run ends and not before', () => {
    const store = makeStore();

    store.getState().init();
    store.getState().startPractice({ id: 7, content: 'hi' });

    // after startPractice, which zeroes the clock along with everything else
    store.getState().setStartTypingTime(1_000);

    store.getState().typePracticeMode('h');
    expect(store.getState().user.statistic, 'nothing saved mid-run').toStrictEqual([]);

    store.getState().typePracticeMode('i');

    expect(store.getState().user.statistic).toMatchObject([
      { mode: 'practice', textId: 7, start: 1_000 },
    ]);
  });

  it('scores nothing once the run is over and the next text has not arrived', () => {
    const store = makeStore();

    store.getState().init();
    store.getState().startPractice({ id: 7, content: 'h' });
    store.getState().setStartTypingTime(1_000);

    store.getState().typePracticeMode('h');
    store.getState().typePracticeMode('x');

    expect(store.getState().main.sessionStatistic.presses, 'one keystroke, not two')
      .toHaveLength(1);
  });
});

describe('the user slice', () => {
  it('replaces arrays rather than concatenating them', () => {
    const store = makeStore();

    store.getState().setUserState({ statistic: [session(1, 5), session(2, 6)] });
    store.getState().setUserState({ statistic: [session(9, 9)] });

    expect(store.getState().user.statistic).toStrictEqual([session(9, 9)]);
  });

  it('merges nested objects and leaves siblings alone', () => {
    const store = makeStore();

    store.getState().setUserState({ metronome: { interval: 900 } });

    expect(store.getState().user.metronome).toStrictEqual({ on: false, interval: 900 });
    expect(store.getState().user.keyboard).toBe('english');
  });

  it('appends a new session and replaces a repeated one', () => {
    const store = makeStore();

    store.getState().addStatistic(session(1, 5));
    store.getState().addStatistic(session(2, 6));
    store.getState().addStatistic(session(1, 99));

    expect(store.getState().user.statistic).toStrictEqual([session(1, 99), session(2, 6)]);
  });

  it('reloads the keys when the keyboard changes', () => {
    const store = makeStore();

    store.getState().init();

    const before = store.getState().main.keys;

    store.getState().processSetUserSettings({ keyboard: 'russian' });
    store.getState().getKeysFromKeyboard();

    const after = store.getState().main.keys;

    expect(after).not.toBe(before);
    expect(after.some(key => /[а-я]/i.test(key.key)), 'russian keys loaded').toBe(true);
  });

  it('resets every slice when the app data is cleared', () => {
    const store = makeStore();

    store.getState().init();
    store.getState().setHiddenChars(false);
    store.getState().setUserState({ email: 'a@b.c' });
    store.getState().setRace('abc');
    store.getState().addTouch('a', 'a');

    store.getState().clearAppData();

    const state = store.getState();

    expect(state.user.email).toBeNull();
    expect(state.user.hiddenChars).toBe(true);
    expect(state.user.statistic).toStrictEqual([]);
    expect(state.main.sessionStatistic.presses).toStrictEqual([]);
    expect(state.fetch.anonymousToken).toBeNull();
    expect(state.practice, 'the run in progress goes with everything else')
      .toStrictEqual({ id: null, typed: '', rest: '' });
  });
});

describe('subscriptions', () => {
  it('fires once per action and sees the new state', () => {
    const store = makeStore();
    const seen: boolean[] = [];

    const unsubscribe = store.subscribe((state: Store) => seen.push(state.user.hiddenChars));

    store.getState().setHiddenChars(false);
    store.getState().setHiddenChars(true);

    unsubscribe();

    store.getState().setHiddenChars(false);

    expect(seen, 'two notifications, none after unsubscribing').toStrictEqual([false, true]);
  });

  it('keeps an untouched slice by reference when another changes', () => {
    const store = makeStore();

    store.getState().init();

    const { practice, syllable } = store.getState();

    store.getState().setHiddenChars(false);

    expect(store.getState().practice).toBe(practice);
    expect(store.getState().syllable).toBe(syllable);
  });
});

// processAction is the fork between the two ways state is persisted, and it does nothing at
// all when import.meta.env.SSR — which is true under a node environment, so these ran without
// executing anything they claimed to cover until vitest.config.mts grew a jsdom project. the
// first assertion is what pins that: it fails, rather than silently passing, if this file is
// ever moved back to an ssr transform.
describe('persisting an anonymous visitor', () => {
  beforeEach(() => {
    tempCookie.clear();
    tempLocalStorage.clear();

    vi.unstubAllGlobals();
  });

  it('runs the client half of processAction at all', () => {
    expect(import.meta.env.SSR, 'these tests need a browser transform').toBe(false);
  });

  it('writes a setting to the cookie and nothing to the server', () => {
    const store = makeStore();

    store.getState().processSetUserSettings({ keyboard: 'russian' });

    expect(document.cookie, 'the compressed cookie is set').toContain('tt_temp=');
    expect(tempCookie.get()).toStrictEqual({ user: { keyboard: 'russian' } });
  });

  it('writes a typed session to localStorage', () => {
    const store = makeStore();

    store.getState().setStartTypingTime(1_000);
    store.getState().addTouch('a', 'a');

    store.getState().processAddStatistic({ mode: 'practice' });

    const stored = tempLocalStorage.get() as { user: { statistic: Session[] } };

    expect(stored.user.statistic, 'one session, with its keystroke').toMatchObject([
      { start: 1_000, keyboard: 'english', presses: [{ character: 'a', hits: 1 }] },
    ]);

    // the flag the server reads in place of the localStorage it cannot see
    expect(document.cookie).toContain('tt_ls=');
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

    expect(tempCookie.get(), 'nothing kept in the browser').toStrictEqual({});

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, params] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];

    expect(url).toBe('/api/user');
    expect(params.method).toBe('PATCH');
    expect(JSON.parse(params.body as string)).toStrictEqual({ keyboard: 'russian' });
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
