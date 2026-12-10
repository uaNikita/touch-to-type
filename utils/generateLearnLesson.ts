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

// a lesson fills two lines of the typing line, and a line is taken to hold 63 characters: what
// it holds in the mono face at a desktop window. a fixed number rather than one measured off the
// page, so every lesson is the same size and the score stays comparable from one to the next —
// at another width, or in a narrower face, two lines of this are anything from one and a half
// to two and a half. 126 is still inside the practice catalogue's 100–200, so a lesson and a
// passage remain comparable pieces of work.
//
// an early level has fewer words than that many characters, so the pool below refills and words
// repeat — which is the drilling, not a flaw in it
export const LINE_CHARS = 63;
export const LESSON_LINES = 2;
export const MAX_CHARS = LINE_CHARS * LESSON_LINES;

// how many times running a combination is typed. once is a fragment of a word; the drill is the
// same join made again before the fingers have forgotten it. three proved too few in use, and
// ten is what was asked for next: it leaves a lesson three or four different joins
export const COMBINATION_REPEATS = 10;

// how many different joins the lesson after a letter opens is built from. every one carries the
// new letter, so a few is all there is — d turns up in five of the frequency list's hundred
const OPENING_JOINS = 6;

// the share of a lesson's pieces that carry its focus letter — the unlocked letter going worst.
// weighting alone was not enough: a word with q in it was drawn five times as often as one
// without, and with seventeen q words against six hundred others that still left a lesson about
// three of them, where n, in two hundred words, got twenty. a fixed share gives a rare letter
// the same practice as a common one
export const FOCUS_SHARE = 0.5;

// the unlocked letter with the lowest score, while any is under the threshold. a tie goes to the
// later letter in the curriculum, which is the newer and the rarer
export const focusOf = (letters: string[], mastery: LetterMastery[]): string | null => {
  const weakest = _.minBy([...letters].reverse(), letter => masteryOf(mastery, letter));

  return weakest !== undefined && masteryOf(mastery, weakest) < MASTERY_THRESHOLD ? weakest : null;
};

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

// where the text has got to on the page: which line, and how much of it is taken
interface Layout {
  line: number;
  used: number;
}

// the layout after `piece`, wrapped the way the typing line wraps it — at a space, with the space
// kept at the end of the line it closes — or null if it would spill past the last line
const place = (layout: Layout, piece: string, lineChars: number, lines: number): Layout | null => {
  let { line, used } = layout;

  for (const token of piece.split(' ')) {
    const width = token.length + 1;

    if (used + width > lineChars) {
      line += 1;
      used = 0;
    }

    if (line > lines || width > lineChars) {
      return null;
    }

    used += width;
  }

  return { line, used };
};

// pieces drawn in proportion to their weights until no more fit on the lines. a piece is not
// drawn twice while anything else in its pool is left, which is what keeps a level with fifteen
// words in it from reading as the same three over and over. an early level runs the pool dry
// inside one lesson and starts it over, so the repeats are spread rather than clumped.
//
// a piece that no longer fits is set aside rather than ending the lesson, so a shorter one can
// take the room left on the last line: the room only ever shrinks, so it will not fit later
// either. a piece is never cut — a lesson cut mid-word asks for something that is not a word.
//
// with a `focus`, the pieces that carry the focus letter and the rest are two pools, and each
// draw takes from the focus letter's with FOCUS_SHARE. each starts over on its own when drawn dry,
// so a rare letter's few words come round again inside one lesson while the rest are still
// unread — the repeats there are the practice.
interface FillOptions {
  // given the last piece, names a word to repeat into whatever room is left at the end, as many
  // times as it fits
  filler?: (last: string) => string;
  focus?: (piece: string) => boolean;
}

const fill = (
  pool: string[],
  weights: number[],
  maxChars: number,
  { filler, focus }: FillOptions = {},
): string => {
  const lineChars = Math.min(LINE_CHARS, maxChars);
  const lines = Math.ceil(maxChars / lineChars);

  const unused = new Set(pool.keys());
  const tooLong = new Set<number>();
  const fits = (index: number) => !tooLong.has(index);

  // without a focus the first is empty, and the rest is the whole pool
  const [focused, others] = _.partition([...pool.keys()], index => focus?.(pool[index]) ?? false);

  const pieces: string[] = [];
  let layout: Layout = { line: 1, used: 0 };

  for (;;) {
    const open = [focused, others].filter(stratum => stratum.some(fits));

    if (!open.length) {
      break;
    }

    const stratum = open.length > 1 && Math.random() >= FOCUS_SHARE ? open[1] : open[0];

    if (!stratum.some(index => unused.has(index) && fits(index))) {
      stratum.forEach(index => unused.add(index));
    }

    const available = stratum.filter(index => unused.has(index) && fits(index));
    const index = available[pickWeighted(available.map(i => weights[i]))];
    const next = place(layout, pool[index], lineChars, lines);

    if (!next) {
      tooLong.add(index);

      continue;
    }

    unused.delete(index);
    pieces.push(pool[index]);
    layout = next;
  }

  // a maxChars smaller than the shortest piece in the pool would otherwise answer with nothing
  if (!pieces.length) {
    return pool[0];
  }

  if (filler) {
    const word = filler(pieces[pieces.length - 1]);
    const extra: string[] = [];

    for (let next = place(layout, word, lineChars, lines); next;
      next = place(layout, word, lineChars, lines)) {
      extra.push(word);
      layout = next;
    }

    if (extra.length) {
      pieces.push(extra.join(' '));
    }
  }

  return pieces.join(' ');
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

  const focus = focusOf(letters, mastery);

  // recomputed per lesson rather than cached, because the whole point is that it moves with
  // the scores — and the pool is a few hundred words at most
  return fill(pool, pool.map(word => weigh(word, mastery)), maxChars, {
    focus: focus ? word => word.includes(focus) : undefined,
  });
};

// each join typed COMBINATION_REPEATS times running — `ed ed ed de de de` — and weighted like
// words are. a lesson for letters just opened is not weighted: every join in it carries them.
// any other gives half its room to the focus letter, as words do — and since the frequency list
// has nothing for x or q, its joins are taken from the words, the way the opening lesson's are
const combinationsLesson: Generator = ({
  language, keys, letters, mastery, opened, maxChars,
}) => {
  const focus = opened.length ? null : focusOf(letters, mastery);

  const joins = _.uniq([
    ...combinationsForLetters(language, keys, letters, opened),
    ...(focus ? combinationsForLetters(language, keys, letters, [focus]) : []),
  ]);

  if (!joins.length) {
    return '';
  }

  const pool = joins.map(join => _.times(COMBINATION_REPEATS, () => join).join(' '));
  const weightOf = (join: string) => (opened.length ? 1 : weigh(join, mastery));

  // ten of a join seldom land on the edge of the second line, and the next ten will not fit, so
  // the room left takes a shorter run of another join and the line ends full
  const filler = (last: string) => {
    const others = joins.filter(join => join !== last.split(' ')[0]);
    const from = others.length ? others : joins;

    return from[pickWeighted(from.map(weightOf))];
  };

  return fill(pool, joins.map(weightOf), maxChars, {
    filler,
    focus: focus ? piece => piece.includes(focus) : undefined,
  });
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
