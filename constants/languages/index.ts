import type {
  KeyboardName, Language, LanguageName, TaggedKeyboard,
} from './types';

import english from './english/index';
import russian from './russian/index';
import german from './german/index';

// the corpora, flat and named. the keyboards come out of the same modules but as their
// own list, tagged with the language they belong to — that tag is the only link between
// a layout and the words a lesson for it is drawn from.
//
// the learn mode's words, combinations and texts are the only corpora anything reads now. russian
// and german have no counted combinations, and the lessons make do without (see russian's index)
export const languages: Language[] = [
  {
    name: 'english',
    learnWords: english.learnWords,
    learnMarkedWords: english.learnMarkedWords,
    learnPassages: english.learnPassages,
    learnExams: english.learnExams,
    learnCombinations: english.learnCombinations,
  },
  {
    name: 'russian',
    learnWords: russian.learnWords,
    learnMarkedWords: russian.learnMarkedWords,
    learnPassages: russian.learnPassages,
    learnExams: russian.learnExams,
  },
  {
    name: 'german',
    learnWords: german.learnWords,
    learnMarkedWords: german.learnMarkedWords,
    learnPassages: german.learnPassages,
    learnExams: german.learnExams,
  },
];

export const keyboards: TaggedKeyboard[] = [
  ...english.keyboards.map(o => ({
    ...o,
    language: 'english' as const,
  })),
  ...russian.keyboards.map(o => ({
    ...o,
    language: 'russian' as const,
  })),
  ...german.keyboards.map(o => ({
    ...o,
    language: 'german' as const,
  })),
];

// the language a layout types, which is what decides the word list, the catalogue and the learn
// course. `user.keyboard` is checked on every way in, so the fallback is for a name nobody ships
export const languageOf = (keyboard: KeyboardName): LanguageName => (
  keyboards.find(({ name }) => name === keyboard)?.language ?? 'english'
);

export default {
  languages,
  keyboards,
};
