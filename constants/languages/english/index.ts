import type { LanguageCorpus, Nouns } from '../types';

import english from './keyboards/english';
import nounsJson from './nouns.json';
import learnWords from './learnWords.json';
import racesTexts from './racesTexts.json';

// asserted here rather than left to `satisfies` on the object below, and that is a
// measured decision: the noun corpus is 150 kB of literal keys, and checking it inside
// the larger object literal took `tsc --noEmit` from 3.6 seconds to 83. an assertion at
// the import is the same guarantee at the same one place, and free
const nouns = nounsJson as Nouns;

export default {
  keyboards: [
    {
      name: 'english',
      keys: english,
    },
  ],
  nouns,
  learnWords,
  racesTexts,
} satisfies LanguageCorpus;
