import _ from 'lodash';

import type { Language, TaggedKeyboard } from './types';

import english from './english/index';
import russian from './russian/index';

// the corpora, flat and named. the keyboards come out of the same modules but as their
// own list, tagged with the language they belong to — that tag is the only link between
// a layout and the syllables a lesson for it is drawn from
export const languages: Language[] = [
  {
    name: 'english',
    ..._.pick(english, ['nouns', 'syllables', 'racesTexts']),
  },
  {
    name: 'russian',
    ..._.pick(russian, ['nouns', 'syllables']),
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
