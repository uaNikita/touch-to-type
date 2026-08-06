import type { LanguageCorpus, Nouns } from '../types';

import russian from './keyboards/russian';
import russianTypewriter from './keyboards/russianTypewriter';
import nounsJson from './nouns.json';

// see the note in ../english/index.ts: the corpus is asserted at the import because
// checking it inside the object literal below costs tsc over a minute
const nouns = nounsJson as Nouns;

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
  nouns,
} satisfies LanguageCorpus;
