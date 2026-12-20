import type { LanguageCorpus } from '../types';

import colemak from './keyboards/colemak';
import dvorak from './keyboards/dvorak';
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
    {
      name: 'dvorak',
      keys: dvorak,
    },
    {
      name: 'colemak',
      keys: colemak,
    },
  ],
  learnWords,
  learnMarkedWords,
  learnPassages: passages,
  learnExams: exams,
  learnCombinations,
} satisfies LanguageCorpus;
