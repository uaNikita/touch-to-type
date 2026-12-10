import _ from 'lodash';

import { languages } from 'constants/languages';
import { MASTERY_THRESHOLD, WEAKNESS_BOOST, masteryOf } from 'constants/learn';
import type { LetterMastery } from 'constants/learn';
import type { LessonKind } from 'constants/lessonKinds';
import type { Key, LanguageName } from 'constants/languages/types';

// the learn mode's lessons, one generator per kind in constants/lessonKinds.ts, and the one thing
// that makes them adaptive: a piece is drawn in proportion to how badly its weakest letter is
// going. utils/generateLesson.ts, which this replaces, spelled words out of scraped syllables —
// nonsense that reads like a language rather than words of one. a lesson of words is real words
// now, filtered to what the visitor has unlocked; a lesson of combinations is the joins between
// letters english actually leans on, which is a drill on purpose rather than nonsense by accident.
//
// nothing here decides what is unlocked or what a score means. that is constants/learn.ts, and
// it is shared with the server so the two cannot disagree.

interface LessonOptions {
  kind?: LessonKind;
  language: LanguageName;
  // the layout being typed on, which is what says which letters share a finger
  keys: Key[];
  // what the level has unlocked. no lesson may contain anything else
  letters: string[];
  mastery: LetterMastery[];
  // the letters that have just opened. a combinations lesson is then built around them alone
  opened?: string[];
  maxChars?: number;
}

type Generator = (options: Required<Omit<LessonOptions, 'kind'>>) => string;

// the floor of the practice catalogue's range, so a lesson is a comparable piece of work. an
// early level has fewer words than that many characters, so the pool below refills and words
// repeat — which is the drilling, not a flaw in it
export const MAX_CHARS = 100;

// how many times running a combination is typed. once is a fragment of a word; the drill is the
// same join made again before the fingers have forgotten it. three keeps a lesson to about ten
// different joins, which is enough to vary and few enough to repeat
export const COMBINATION_REPEATS = 3;

// how many different joins the lesson after a letter opens is built from. every one carries the
// new letter, so a few is all there is — d turns up in five of the frequency list's hundred
const OPENING_JOINS = 6;

// 0 for a letter at or past the threshold, 1 for one never typed. a letter that is done
// weighs nothing extra — it still turns up inside the words the weak ones live in
const weaknessOf = (mastery: LetterMastery[], character: string) => (
  Math.max(0, MASTERY_THRESHOLD - masteryOf(mastery, character)) / MASTERY_THRESHOLD
);

// the weakest letter in the piece decides its weight. averaging would bury a single bad letter
// under the four good ones beside it, which is the opposite of the point
const weigh = (piece: string, mastery: LetterMastery[]) => (
  1 + WEAKNESS_BOOST * Math.max(...[...new Set(piece)].map(c => weaknessOf(mastery, c)))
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

// pieces drawn in proportion to their weights until the next one would not fit. a piece is not
// drawn twice while anything else is left, which is what keeps a level with fifteen words in it
// from reading as the same three over and over. an early level runs the pool dry inside one
// lesson and starts it over, so the repeats are spread rather than clumped
const fill = (pool: string[], weights: number[], maxChars: number): string => {
  const unused = new Set(pool.keys());

  const pieces: string[] = [];
  let length = 0;

  while (length < maxChars) {
    if (!unused.size) {
      pool.forEach((_piece, index) => unused.add(index));
    }

    const available = [...unused];
    const index = available[pickWeighted(available.map(i => weights[i]))];

    unused.delete(index);

    const piece = pool[index];

    // the last piece only goes in if it fits: a lesson cut mid-word asks the visitor to type
    // something that is not a word
    if (length + piece.length + (pieces.length ? 1 : 0) > maxChars) {
      break;
    }

    pieces.push(piece);
    length += piece.length + (pieces.length > 1 ? 1 : 0);
  }

  // a maxChars smaller than the shortest piece in the pool would otherwise answer with nothing
  return pieces.length ? pieces.join(' ') : pool[0];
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

// the pairs one finger has to make twice running — ed, un, ce on qwerty — most common first.
// worked out from the layout rather than written down, so a layout fingered differently gets its
// own; and only the pairs real words contain, since fv is a finger's move too and nobody will
// ever type it. once per layout: the words do not change under it
const sameFingerCache = new WeakMap<Key[], string[]>();

const sameFingerJoins = (keys: Key[], words: string[]): string[] => {
  const cached = sameFingerCache.get(keys);

  if (cached) {
    return cached;
  }

  const fingerOf = new Map(keys
    .filter(({ type }) => type === 'letter')
    .map(({ key, finger, hand }) => [key, `${hand} ${finger}`]));

  const counts = _.countBy(words.flatMap(word => _.range(word.length - 1)
    .map(i => word.slice(i, i + 2))
    .filter(pair => pair[0] !== pair[1]
      && fingerOf.has(pair[0]) && fingerOf.get(pair[0]) === fingerOf.get(pair[1]))));

  const joins = _.sortBy(Object.keys(counts), join => -counts[join]);

  sameFingerCache.set(keys, joins);

  return joins;
};

// two- and three-letter runs out of the word list that carry one of `letters` and nothing still
// locked, most common first. what the lesson after a letter opens falls back on when the
// frequency list has little for it: x is in none of its hundred
const joinsInWords = (words: string[], allowed: Set<string>, letters: string[]): string[] => {
  const runs = words.flatMap(word => [2, 3].flatMap(size => _.range(word.length - size + 1)
    .map(i => word.slice(i, i + size))));

  const counts = _.countBy(runs.filter(run => (
    letters.some(letter => run.includes(letter)) && [...run].every(c => allowed.has(c))
  )));

  return _.sortBy(Object.keys(counts), run => -counts[run]);
};

// what a combinations lesson is drawn from: the language's frequency list and the layout's
// one-finger pairs, cut to what the level has unlocked. with letters just opened, only the joins
// that carry them — the frequency list's first, then the word list's
export const combinationsForLetters = (
  language: LanguageName,
  keys: Key[],
  letters: string[],
  opened: string[] = [],
): string[] => {
  const allowed = new Set(letters);
  const words = wordsFor(language);

  const listed = _.uniq([
    ...(_.find(languages, { name: language })?.learnCombinations ?? []),
    ...sameFingerJoins(keys, words),
  ]).filter(join => [...join].every(character => allowed.has(character)));

  if (!opened.length) {
    return listed;
  }

  return _.uniq([
    ...listed.filter(join => opened.some(letter => join.includes(letter))),
    ...joinsInWords(words, allowed, opened),
  ]).slice(0, OPENING_JOINS);
};

const wordsLesson: Generator = ({
  language, letters, mastery, maxChars,
}) => {
  const pool = wordsForLetters(language, letters);

  if (!pool.length) {
    return '';
  }

  // recomputed per lesson rather than cached, because the whole point is that it moves with
  // the scores — and the pool is a few hundred words at most
  return fill(pool, pool.map(word => weigh(word, mastery)), maxChars);
};

// each join typed COMBINATION_REPEATS times running — `ed ed ed de de de` — and weighted like
// words are. a lesson for letters just opened is not weighted: every join in it carries them
const combinationsLesson: Generator = ({
  language, keys, letters, mastery, opened, maxChars,
}) => {
  const joins = combinationsForLetters(language, keys, letters, opened);

  if (!joins.length) {
    return '';
  }

  const pool = joins.map(join => _.times(COMBINATION_REPEATS, () => join).join(' '));

  return fill(pool, joins.map(join => (opened.length ? 1 : weigh(join, mastery))), maxChars);
};

// typed over every kind, so a kind added to constants/lessonKinds.ts without a generator here is
// a compile error rather than a lesson that comes back empty
const GENERATORS: Record<LessonKind, Generator> = {
  words: wordsLesson,
  combinations: combinationsLesson,
};

const generateLearnLesson = ({
  kind = 'words', opened = [], maxChars = MAX_CHARS, ...rest
}: LessonOptions): string => GENERATORS[kind]({ ...rest, opened, maxChars });

export default generateLearnLesson;
