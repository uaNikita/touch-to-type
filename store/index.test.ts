// drives the store's actions — the layer SSR never reaches and the browser is otherwise
// the only way to. no network is touched: every action that persists goes through
// processAction, which only calls the server for a signed-in visitor, and these stores
// have no email
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { defaults, defaultsWhichCanBeOverwrittenByLS } from 'constants/defaultState';
import type { Session, TextEntity } from 'constants/defaultState';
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
});

// `entities` and `letters` are null until something fills them, and every test here runs
// after the seed that does
const entitiesOf = (store: AppStore): TextEntity[] => store.getState().text.entities!;

const lettersOf = (store: AppStore): string[] => (
  store.getState().syllable.free.options.letters!
);

describe('store construction', () => {
  it('gives every slice its data', () => {
    const store = makeStore();
    const state = store.getState();

    expect(Object.keys(serialize(store)).sort()).toStrictEqual(
      ['fetch', 'main', 'race', 'syllable', 'text', 'user'],
    );

    expect(state.user.keyboard).toBe('english');
    expect(state.syllable.mode).toBe('fingers');
    expect(entitiesOf(store)).toHaveLength(2);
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
    expect(Array.isArray(payload.text.entities)).toBe(true);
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
    expect(state.text).not.toBe(defaults.text);
    expect(entitiesOf(makeStore())).not.toBe(defaultsWhichCanBeOverwrittenByLS.text.entities);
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

  it('tallies hits and typos per character', () => {
    const store = makeStore();
    const { addTouch } = store.getState();

    addTouch(true, 'a');
    addTouch(true, 'a');
    addTouch(false, 'a');
    addTouch(false, 'b');

    expect(store.getState().main.sessionStatistic.presses).toStrictEqual([
      { character: 'a', hits: 2, typos: 1 },
      { character: 'b', typos: 1 },
    ]);
  });

  it('does not carry a zeroed session into the next one', () => {
    const store = makeStore();

    store.getState().addTouch(true, 'a');
    store.getState().zeroingStatic();
    expect(store.getState().main.sessionStatistic).toStrictEqual({
      presses: [],
      start: undefined,
    });

    store.getState().addTouch(true, 'z');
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
      { character: first, hits: 1 },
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
    expect(state.main.sessionStatistic.presses).toStrictEqual([
      { character: wrong, typos: 1 },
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

describe('the text mode', () => {
  it('adds, types, refreshes, updates and removes', () => {
    const store = makeStore();

    store.getState().addText('hello');
    expect(entitiesOf(store).at(-1)).toStrictEqual({ id: 2, typed: '', last: 'hello' });

    store.getState().typeEntitie(2);
    store.getState().typeEntitie(2);
    expect(entitiesOf(store).at(-1)).toStrictEqual({ id: 2, typed: 'he', last: 'llo' });

    store.getState().refreshText(2);
    expect(entitiesOf(store).at(-1)).toStrictEqual({ id: 2, typed: '', last: 'hello' });

    store.getState().updateText(2, 'bye');
    expect(entitiesOf(store).at(-1)).toStrictEqual({ id: 2, typed: '', last: 'bye' });

    store.getState().removeText(2);
    expect(entitiesOf(store)).toHaveLength(2);
    expect(entitiesOf(store)[0].id, 'the other entities are untouched').toBe(0);
  });

  it('moves the selection when the selected text is deleted', () => {
    const store = makeStore();

    store.getState().processSelectText(0);
    expect(store.getState().text.selectedId).toBe(0);

    store.getState().processRemoveText(0);

    expect(entitiesOf(store)).toHaveLength(1);
    expect(entitiesOf(store)[0].id).toBe(1);
    expect(store.getState().text.selectedId, 'selection followed to the remaining text')
      .toBe(1);
  });

  it('leaves the selection alone when another text is deleted', () => {
    const store = makeStore();

    store.getState().processSelectText(1);
    store.getState().processRemoveText(0);

    expect(store.getState().text.selectedId).toBe(1);
  });

  it('clears the selection rather than throwing on the last text', () => {
    const store = makeStore();

    store.getState().processSelectText(0);
    store.getState().processRemoveText(1);
    store.getState().processRemoveText(0);

    expect(entitiesOf(store)).toStrictEqual([]);
    expect(store.getState().text.selectedId).toBeNull();
  });

  it('advances the selected entity only', () => {
    const store = makeStore();

    store.getState().init();
    store.getState().processSelectText(0);

    const before = entitiesOf(store);
    const first = before[0].last[0];

    store.getState().typeTextMode(first);

    const after = entitiesOf(store);

    expect(after[0].typed).toBe(first);
    expect(after[1], 'the other text keeps its reference').toBe(before[1]);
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
    store.getState().addTouch(true, 'a');

    store.getState().clearAppData();

    const state = store.getState();

    expect(state.user.email).toBeNull();
    expect(state.user.hiddenChars).toBe(true);
    expect(state.user.statistic).toStrictEqual([]);
    expect(state.main.sessionStatistic.presses).toStrictEqual([]);
    expect(state.fetch.anonymousToken).toBeNull();
    expect(entitiesOf(store)).toHaveLength(2);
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

    const { text, syllable } = store.getState();

    store.getState().setHiddenChars(false);

    expect(store.getState().text).toBe(text);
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
    store.getState().addTouch(true, 'a');

    store.getState().processAddStatistic();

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
