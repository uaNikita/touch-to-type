import _ from 'lodash';

import { languages, keyboards } from 'constants/languages';

// one entry of the corpus once it has been narrowed to the letters of the lesson.
// `used` is what keeps a syllable from appearing twice in the same lesson
interface Syllable {
  syllable: string;
  quantity: number;
  used: boolean;
}

// keyed by syllable length — the corpus holds 2, 3 and 4
type SyllablePool = Record<string, Syllable[]>;

interface LessonOptions {
  keyboard: string;
  maxLettersInWord: number;
  letters: string[];
}

interface WordOptions {
  wordLength: number;
  syllables: SyllablePool;
  letters: string[];
}

const minWordLength = 3;
const maxChars = 50;

// the keys are the values to draw from and the values their weight, so `{ 2: 5, 3: 3 }`
// reads as "a syllable of two five times as often as one of three"
const getRandomWithPriority = (weights: Record<number, number>): number => (
  _(weights)
    .map((weight, value) => _.times(weight, _.constant(parseInt(value, 10))))
    .flatten()
    // every caller passes a literal, so the pool is never empty
    .sample()!
);

const generateSyllableFromLetters = (length: number, letters: string[]): string => (
  _.times(length, () => _.sample(letters)).join('')
);

// takes a syllable out of the pool rather than only reading it: the one it returns is
// marked used and will not come back
const getAvailableSyllable = (pool: SyllablePool, length: number): string | undefined => {
  const available = pool[length].filter(({ used }) => !used);

  if (!available.length) {
    return undefined;
  }

  const chosen = _.sample(available)!;

  chosen.used = true;

  return chosen.syllable;
};

const getWord = ({ wordLength, syllables, letters }: WordOptions): string => {
  const sequence: number[] = [];
  let sum = 0;

  while (sum < wordLength) {
    const remainder = wordLength - sum;

    let length: number;

    if (remainder > 5) {
      length = getRandomWithPriority({ 2: 5, 3: 3, 4: 1 });
    }
    else if (remainder === 5) {
      length = getRandomWithPriority({ 2: 5, 3: 3 });
    }
    else if (remainder === 4) {
      length = getRandomWithPriority({ 2: 5, 4: 1 });
    }
    else {
      // 3 or 2: the steps above are 2, 3 and 4 and a word is at least three characters,
      // so a remainder of 1 never comes up
      length = remainder;
    }

    sequence.push(length);
    sum += length;
  }

  return sequence
    .map(length => {
      const syllable = getAvailableSyllable(syllables, length);

      if (syllable) {
        return syllable;
      }

      // nothing of that length left in the pool. four tries two twos before it gives up
      // and spells the run out of random letters
      if (length === 4) {
        return _.times(2, () => (
          getAvailableSyllable(syllables, 2) || generateSyllableFromLetters(2, letters)
        )).join('');
      }

      return generateSyllableFromLetters(length, letters);
    })
    .join('');
};

export default ({ keyboard, maxLettersInWord, letters }: LessonOptions): string => {
  // both lookups are by a name the store holds, and neither can miss unless it has
  // gone stale — a keyboard that is not in constants/languages is a crash either way
  const { language } = _.find(keyboards, { name: keyboard })!;
  const { syllables } = _.find(languages, { name: language })!;

  const regex = new RegExp(`^[${letters.join('')}]+$`);

  // one pass over the corpus per lesson, keeping only what the chosen letters can spell.
  // the entries are built fresh here, which is what lets getAvailableSyllable mark them
  const pool: SyllablePool = _.mapValues(syllables, group => (
    _(group)
      .map((quantity: number, syllable: string) => ({ quantity, syllable, used: false }))
      .filter(({ syllable }) => regex.test(syllable))
      .value()
  ));

  let lesson = '';

  while (lesson.length <= maxChars) {
    const { length } = lesson;

    let wordLength = _.random(minWordLength, maxLettersInWord);

    if (length + wordLength > maxChars) {
      wordLength = maxChars - length;

      if (wordLength < minWordLength) {
        break;
      }
    }

    lesson += `${getWord({ wordLength, syllables: pool, letters })} `;
  }

  return lesson.slice(0, -1);
};
