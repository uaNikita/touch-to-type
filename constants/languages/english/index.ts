import type { LanguageCorpus } from '../types';

import english from './keyboards/english';
import learnCombinations from './learnCombinations';
import learnMarkedWords from './learnMarkedWords';
import { exams, passages } from './learnTexts';
import learnWords from './learnWords.json';

export default {
  keyboards: [
    {
      name: 'english',
      keys: english,
    },
  ],
  learnWords,
  learnMarkedWords,
  learnPassages: passages,
  learnExams: exams,
  learnCombinations,
} satisfies LanguageCorpus;
