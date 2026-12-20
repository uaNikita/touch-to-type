import type { LanguageCorpus } from '../types';

import russian from './keyboards/russian';
import russianMac from './keyboards/russianMac';
import russianTypewriter from './keyboards/russianTypewriter';
import learnMarkedWords from './learnMarkedWords';
import { exams, passages } from './learnTexts';
import learnWords from './learnWords.json';

// no learnCombinations: there is no count of russian letter runs as plain as Norvig's english
// one to cite, so the combination lessons fall back on the runs the word list carries most often
// (utils/generateLearnLesson.ts)
export default {
  keyboards: [
    {
      name: 'russian',
      keys: russian,
    },
    {
      name: 'russianMac',
      keys: russianMac,
    },
    {
      name: 'russianTypewriter',
      keys: russianTypewriter,
    },
  ],
  learnWords,
  learnMarkedWords,
  learnPassages: passages,
  learnExams: exams,
} satisfies LanguageCorpus;
