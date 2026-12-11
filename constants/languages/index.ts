import type { Language, TaggedKeyboard } from './types';

import english from './english/index';
import russian from './russian/index';

// the corpora, flat and named. the keyboards come out of the same modules but as their
// own list, tagged with the language they belong to — that tag is the only link between
// a layout and the words a lesson for it is drawn from.
//
// one entry carries nothing at all, and that is the honest shape: the learn mode's words and
// combinations are the only corpora anything reads now, and only english ships them
export const languages: Language[] = [
  {
    name: 'english',
    learnWords: english.learnWords,
    learnMarkedWords: english.learnMarkedWords,
    learnCombinations: english.learnCombinations,
  },
  {
    name: 'russian',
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
];

export default {
  languages,
  keyboards,
};
