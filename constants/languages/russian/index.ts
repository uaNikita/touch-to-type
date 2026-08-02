import type { LanguageCorpus, Nouns, Syllables } from '../types';

import russian from './keyboards/russian';
import russianTypewriter from './keyboards/russianTypewriter';
import nounsJson from './nouns.json';
import syllablesJson from './syllables.json';

// see the note in ../english/index.ts: the corpora are asserted at the import because
// checking them inside the object literal below costs tsc over a minute
const nouns = nounsJson as Nouns;
const syllables = syllablesJson as Syllables;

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
  syllables,
} satisfies LanguageCorpus;
