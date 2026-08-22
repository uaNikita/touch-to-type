import type { LanguageCorpus } from '../types';

import russian from './keyboards/russian';
import russianTypewriter from './keyboards/russianTypewriter';

export default {
  keyboards: [
    {
      name: 'russian',
      keys: russian,
    },
    {
      name: 'russianTypewriter',
      keys: russianTypewriter,
    },
  ],
} satisfies LanguageCorpus;
