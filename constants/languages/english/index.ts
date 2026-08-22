import type { LanguageCorpus } from '../types';

import english from './keyboards/english';
import learnWords from './learnWords.json';

export default {
  keyboards: [
    {
      name: 'english',
      keys: english,
    },
  ],
  learnWords,
} satisfies LanguageCorpus;
