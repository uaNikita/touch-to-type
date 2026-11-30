import _ from 'lodash';

import { languages } from 'constants/languages';
import { MASTERY_THRESHOLD, WEAKNESS_BOOST, masteryOf } from 'constants/learn';
import type { LetterMastery } from 'constants/learn';
import type { LanguageName } from 'constants/languages/types';

// the learn mode's lessons, and the one thing that makes them adaptive: a word is drawn in
// proportion to how badly its weakest letter is going. utils/generateLesson.ts, which this
// replaces, spelled words out of scraped syllables — nonsense that reads like a language
// rather than words of one. these are real words, filtered to what the visitor has unlocked.
//
// nothing here decides what is unlocked or what a score means. that is constants/learn.ts, and
// it is shared with the server so the two cannot disagree.

interface LessonOptions {
  language: LanguageName;
  // what the level has unlocked. no lesson may contain anything else
  letters: string[];
  mastery: LetterMastery[];
  maxChars?: number;
}

// the floor of the practice catalogue's range, so a lesson is a comparable piece of work. an
// early level has fewer words than that many characters, so the pool below refills and words
// repeat — which is the drilling, not a flaw in it
export const MAX_CHARS = 100;

// 0 for a letter at or past the threshold, 1 for one never typed. a letter that is done
// weighs nothing extra — it still turns up inside the words the weak ones live in
const weaknessOf = (mastery: LetterMastery[], character: string) => (
  Math.max(0, MASTERY_THRESHOLD - masteryOf(mastery, character)) / MASTERY_THRESHOLD
);

// the weakest letter in the word decides its weight. averaging would bury a single bad letter
// under the four good ones beside it, which is the opposite of the point
const weigh = (word: string, mastery: LetterMastery[]) => (
  1 + WEAKNESS_BOOST * Math.max(...[...new Set(word)].map(c => weaknessOf(mastery, c)))
);

// the index of one weight, drawn in proportion to it
const pickWeighted = (weights: number[]): number => {
  let point = Math.random() * _.sum(weights);

  for (let i = 0; i < weights.length; i += 1) {
    point -= weights[i];

    if (point <= 0) {
      return i;
    }
  }

  return weights.length - 1;
};

// the words this language ships for the mode, kept whole per language so the filter below is
// the only pass that runs per lesson
const wordsFor = (language: LanguageName) => (
  _.find(languages, { name: language })?.learnWords ?? []
);

export const wordsForLetters = (language: LanguageName, letters: string[]): string[] => {
  const allowed = new Set(letters);

  return wordsFor(language).filter(word => [...word].every(character => allowed.has(character)));
};

const generateLearnLesson = ({
  language, letters, mastery, maxChars = MAX_CHARS,
}: LessonOptions): string => {
  const pool = wordsForLetters(language, letters);

  if (!pool.length) {
    return '';
  }

  // recomputed per lesson rather than cached, because the whole point is that it moves with
  // the scores — and the pool is a few hundred words at most
  const weights = pool.map(word => weigh(word, mastery));

  // a word is not drawn twice while anything else is left, which is what keeps a level with
  // fifteen words in it from reading as the same three over and over. an early level runs the
  // pool dry inside one lesson and starts it over, so the repeats are spread rather than clumped
  const unused = new Set(pool.keys());

  const words: string[] = [];
  let length = 0;

  while (length < maxChars) {
    if (!unused.size) {
      pool.forEach((_word, index) => unused.add(index));
    }

    const available = [...unused];
    const index = available[pickWeighted(available.map(i => weights[i]))];

    unused.delete(index);

    const word = pool[index];

    // the last word only goes in if it fits: a lesson cut mid-word asks the visitor to type
    // something that is not a word
    if (length + word.length + (words.length ? 1 : 0) > maxChars) {
      break;
    }

    words.push(word);
    length += word.length + (words.length > 1 ? 1 : 0);
  }

  // a maxChars smaller than the shortest word in the pool would otherwise answer with nothing
  return words.length ? words.join(' ') : pool[0];
};

export default generateLearnLesson;
