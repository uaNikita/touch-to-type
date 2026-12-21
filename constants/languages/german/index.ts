import type { LanguageCorpus } from '../types';

import german from './keyboards/german';
import learnMarkedWords from './learnMarkedWords';
import { exams, passages } from './learnTexts';
import learnWords from './learnWords.json';

// no learnCombinations, as in russian: the combination lessons fall back on the runs the word
// list carries most often (utils/generateLearnLesson.ts)
export default {
  keyboards: [
    {
      name: 'german',
      keys: german,
    },
  ],
  learnWords,
  learnMarkedWords,
  learnPassages: passages,
  learnExams: exams,
} satisfies LanguageCorpus;
