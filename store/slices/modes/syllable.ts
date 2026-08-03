import _ from 'lodash';
import { differenceInSeconds } from 'date-fns';

import {
  tempCookie,
  generateLesson,
  getFingersSet,
  getDefaultFingersSetSize,
  getDefaultFreeLetters,
  mergeState,
} from 'utils';

import { defaults } from 'constants/defaultState';
import type { FingersOptions, FreeOptions, SyllableMode, SyllableState } from 'constants/defaultState';

import type {
  FreeOptionsUpdate,
  LettersInstruction,
  Slice,
  SliceApi,
  SyllableActions,
} from '../../types';

// cloned so that live state and constants/defaultState never share a nested object
const initialState = (): SyllableState => _.cloneDeep(defaults.syllable);

// the free keyboard reports one key at a time, so `letters` arrives as an instruction
// rather than a value — the whole set only on `set`
const applyLetters = (
  letters: string[] | null,
  [type, value]: LettersInstruction,
): string[] => {
  switch (type) {
    case 'set':
      return value;

    case 'add':
      return _.union(letters ?? [], [value]);

    case 'remove':
      return _.without(letters ?? [], value);

    default:
      return letters ?? [];
  }
};

export default (
  { patch, reset, get }: SliceApi<'syllable'>,
): Slice<'syllable', SyllableActions> => {
  const updateOptions = (
    mode: SyllableMode,
    options: Partial<FingersOptions> | Partial<FreeOptions>,
  ) => patch(syllable => ({
    [mode]: {
      ...syllable[mode],
      options: { ...syllable[mode].options, ...options },
    },
  } as Partial<SyllableState>));

  const setExample = (mode: SyllableMode, example: string) => patch(syllable => ({
    [mode]: { ...syllable[mode], example },
  } as Partial<SyllableState>));

  const generateFingersLesson = () => {
    const { main, user, syllable } = get();

    const fingersSet = getFingersSet(main.keys);

    fingersSet.splice(syllable.fingers.options.setSize ?? fingersSet.length);

    return generateLesson({
      keyboard: user.keyboard,
      maxLettersInWord: syllable.fingers.options.maxLettersInWord,
      letters: _.flatten(fingersSet),
    });
  };

  const generateFreeLesson = () => {
    const { user, syllable } = get();
    const { maxLettersInWord, letters } = syllable.free.options;

    return generateLesson({
      keyboard: user.keyboard,
      maxLettersInWord,
      letters: letters ?? [],
    });
  };

  // regenerating the active mode's lesson is the same three steps everywhere
  const regenerate = (mode: SyllableMode) => {
    const lesson = mode === 'fingers' ? generateFingersLesson() : generateFreeLesson();

    setExample(mode, lesson);

    return lesson;
  };

  const saveSettings = _.throttle(
    (settings: unknown) => get().fetchJSON('/api/syllable', { method: 'PATCH', body: settings }),
    1000,
  );

  const saveOptions = _.throttle(
    (mode: SyllableMode, options: unknown) => (
      get().fetchJSON('/api/syllable', { body: { [mode]: options } })
    ),
    1000,
  );

  return {
    syllable: initialState(),

    clearSyllableState: () => reset(initialState()),

    setSyllableState: data => patch(syllable => mergeState(syllable, data)),

    setSyllableMode: mode => patch({ mode }),

    setCurrentLesson: lesson => patch({ lesson: { typed: '', rest: lesson } }),

    setFingersExample: example => setExample('fingers', example),

    setFreeExample: example => setExample('free', example),

    updateFingersOptions: options => updateOptions('fingers', options),

    updateFreeOptions: ({ letters, ...options }: FreeOptionsUpdate) => updateOptions('free', letters
      ? { ...options, letters: applyLetters(get().syllable.free.options.letters, letters) }
      : options),

    typeOnLesson: () => patch(({ lesson: { typed, rest } }) => ({
      lesson: { typed: typed + rest[0], rest: rest.substring(1) },
    })),

    // the api keeps a mode's options directly under its name while the store nests them
    // one deeper, under `options`. the two shapes are built separately: dispatching the
    // api one into the store put a `letters` and a `maxLettersInWord` alongside `options`
    processSetSyllableSettings: ({ free, fingers, ...rest }) => {
      const body: Record<string, unknown> = { ...rest };

      if (free && free.options) {
        get().updateFreeOptions(free.options);

        body.free = get().syllable.free.options;
      }

      if (fingers && fingers.options) {
        get().updateFingersOptions(fingers.options);

        body.fingers = get().syllable.fingers.options;
      }

      get().setSyllableState(rest);

      return get().processAction(
        () => tempCookie.path('syllable', get().syllable),
        () => saveSettings(body),
      );
    },

    processSetSyllableOptions: ({ mode, options }) => {
      if (mode === 'fingers') {
        get().updateFingersOptions(options);
      }
      else if (mode === 'free') {
        get().updateFreeOptions(options);
      }

      return get().processAction(
        () => tempCookie.path(`syllable.${mode}.options`, get().syllable[mode].options),
        () => saveOptions(mode, options),
      );
    },

    setCurrentLessonFromCurrentMode: () => {
      const { syllable } = get();

      get().setCurrentLesson(syllable[syllable.mode].example);
    },

    generateAndSetLessonForMode: mode => {
      const lesson = regenerate(mode);

      // if current mode is active then we change lesson for typing also
      if (mode === get().syllable.mode) {
        get().setCurrentLesson(lesson);
      }
    },

    updateSyllableCharToType: () => {
      const { rest } = get().syllable.lesson;

      get().setCharToType(rest ? rest[0] : null);
    },

    typeSyllableMode: character => {
      const { rest } = get().syllable.lesson;
      const hit = rest[0] === character;

      get().typeChar(character, !hit);

      get().addTouch(hit, character);

      if (hit) {
        get().typeOnLesson();

        // if this is last character of line need to refresh it
        if (rest.length === 1) {
          get().setCurrentLesson(regenerate(get().syllable.mode));
        }

        get().updateSyllableCharToType();
      }

      if (differenceInSeconds(Date.now(), get().main.sessionStatistic.start!) > 10) {
        get().processAddStatistic();
      }
    },

    initLessons: () => {
      const { main, syllable } = get();

      if (!syllable.fingers.options.setSize) {
        get().processSetSyllableOptions({
          mode: 'fingers',
          options: { setSize: getDefaultFingersSetSize(main.keys) },
        });
      }

      if (!syllable.free.options.letters) {
        get().processSetSyllableOptions({
          mode: 'free',
          options: { letters: ['set', getDefaultFreeLetters(main.keys)] },
        });
      }

      const examples = {
        fingers: regenerate('fingers'),
        free: regenerate('free'),
      };

      get().setCurrentLesson(examples[get().syllable.mode]);
    },
  };
};
