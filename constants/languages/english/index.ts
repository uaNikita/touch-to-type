import type { LanguageCorpus, Nouns, Syllables } from '../types';

import english from './keyboards/english';
import nounsJson from './nouns.json';
import syllablesJson from './syllables.json';
import racesTexts from './racesTexts.json';

// asserted here rather than left to `satisfies` on the object below, and that is a
// measured decision: the corpora are 150 and 320 kB of literal keys, and checking them
// inside the larger object literal took `tsc --noEmit` from 3.6 seconds to 83. an
// assertion at the import is the same guarantee at the same one place, and free
const nouns = nounsJson as Nouns;
const syllables = syllablesJson as Syllables;

export default {
  keyboards: [
    {
      name: 'english',
      keys: english,
    },
  ],
  nouns,
  syllables,
  racesTexts,
} satisfies LanguageCorpus;
