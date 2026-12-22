import * as _ from 'lodash-es';

import { languages } from 'constants/languages';
import {
  CAPITALS, COURSES, MASTERY_THRESHOLD, WEAKNESS_BOOST, masteryOf, unitsOf,
} from 'constants/learn';
import type { LetterMastery } from 'constants/learn';
import type { LessonKind } from 'constants/lessonKinds';
import type { Key, LanguageName } from 'constants/languages/types';

// the learn mode's lessons, one generator per kind in constants/lessonKinds.ts, and the one thing
// that makes them adaptive: a piece is drawn in proportion to how badly its weakest letter is
// going. utils/generateLesson.ts, which this replaces, spelled words out of scraped syllables —
// nonsense that reads like a language rather than words of one. a lesson of words is real words
// now, filtered to what the visitor has unlocked; a lesson of combinations is the joins between
// letters the language actually leans on, which is a drill on purpose rather than nonsense by
// accident; and one of prose is whole sentences, once enough is open to spell them.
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
  // what the lesson before this one was, so that its texts do not come round twice running
  previous?: string;
  maxChars?: number;
}

type Generator = (options: Required<Omit<LessonOptions, 'kind'>>) => string;

// a lesson is measured in lines of the typing line, and a line is taken to hold 63 characters:
// what it holds in the mono face at a desktop window. a fixed number rather than one measured off
// the page, so a lesson is the same size at every width — at another one, or in a narrower face,
// two lines of this are anything from one and a half to two and a half.
//
// an early level has fewer words than that many characters, so the pool below refills and words
// repeat — which is the drilling, not a flaw in it
export const LINE_CHARS = 63;

// how many lines a lesson fills: two at first, one more for each third of the alphabet, and five
// once the marks open — about two minutes at the pace a visitor has by then. a lesson that stayed
// two lines got shorter as the typing got faster, which is the wrong way round: practice runs
// should lengthen from about half a minute to two or three, or the stamina a real page asks for is
// never built (L. J. West, Implications of Research for Teaching Typewriting, 1974)
export const FIRST_LINES = 2;
export const LAST_LINES = 5;

export const linesFor = (level: number, language: LanguageName): number => Math.min(
  LAST_LINES,
  FIRST_LINES + Math.floor(
    ((LAST_LINES - FIRST_LINES) * (level - 1)) / COURSES[language].alphabetLevel,
  ),
);

// what the first lessons hold, and what every lesson's score is reckoned over — see
// `lessonMetrics` in store/slices/modes/learn.ts. 126 is inside the practice catalogue's 100–200
export const FIRST_CHARS = LINE_CHARS * FIRST_LINES;

// how many times running a combination is typed. once is a fragment of a word; the drill is the
// same join made again before the fingers have forgotten it.
//
// short runs that come back beat one long one: of one, three and six shots running from a spot,
// three and then round again taught basketball players most (Landin & Hebert, 1997), and typists
// learn more from lines that vary than from a line repeated (West, 1974). nobody has compared
// three with four, or tried either on key pairs. it is four because three felt too few here, when
// a join was typed three times and did not come back; it was ten after that
export const COMBINATION_REPEATS = 4;

// how many runs of every join a lesson has room for at the least, which is what decides how many
// joins it takes: two runs of four is about the practice one run of ten was, over more joins
export const COMBINATION_ROUNDS = 2;

// the most joins a letter brings with it, to the lesson after it opens and to one it is the focus
// of. a few is all there is — d turns up in five of the frequency list's hundred — and a lesson of
// two lines has room for the four or five commonest
const OPENING_JOINS = 6;

// the share of a lesson's pieces that carry its focus letter — the unlocked letter going worst.
// weighting alone was not enough: a word with q in it was drawn five times as often as one
// without, and with seventeen q words against six hundred others that still left a lesson about
// three of them, where n, in two hundred words, got twenty. a fixed share gives a rare letter
// the same practice as a common one.
//
// combinations do not read it: they take their joins from the two lists in turn, which is half
// whatever this says (`pickJoins`)
export const FOCUS_SHARE = 0.5;

// how often a word is dressed in a mark that sits on a word rather than inside it, while nothing
// pulls on that mark: a capital to start a sentence and the odd one besides, a full stop or a comma
// every eight to ten words, a question much less often. a mark going badly is boosted the way a
// weak letter's words are, and the focus takes FOCUS_SHARE of the words, so a mark is drilled as
// hard as a letter would be. the apostrophe and the hyphen are not here: they live inside words,
// and are drawn with them (learnMarkedWords.ts).
//
// russian sets a comma before nearly every clause, so it gets twice the commas for the same full
// stops — in the practice catalogue's passages, one comma in eight words against one full stop in
// sixteen, where english sets about as many of each
const DRESSING: Record<LanguageName, Record<string, number>> = {
  english: {
    [CAPITALS]: 0.08, '.': 0.12, ',': 0.1, '?': 0.04,
  },
  russian: {
    [CAPITALS]: 0.08, '.': 0.1, ',': 0.2, '?': 0.04,
  },
  // german sets more commas than full stops too: 1.2 for every one over ten articles of the german
  // wikipedia, 3.3 in Kafka's Die Verwandlung. half as many again is between the two.
  //
  // no rate for capitals: inside a german sentence a capital says the word is a noun, so one put
  // on any other word would drill a misspelling. a capital starts a sentence and nothing more, and
  // the nouns, which bring their own, take the focus's half of the words as a letter's words would
  german: {
    '.': 0.1, ',': 0.15, '?': 0.04,
  },
};

// the units a piece exercises — see `unitsOf`. kept, since every lesson asks it of the whole word
// list again, and the pieces are the words and joins the language ships, which do not change
const unitsCache = new Map<string, Set<string>>();

const unitsIn = (piece: string) => {
  let units = unitsCache.get(piece);

  if (!units) {
    units = new Set([...piece.replaceAll(' ', '')].flatMap(unitsOf));
    unitsCache.set(piece, units);
  }

  return units;
};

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
  1 + WEAKNESS_BOOST * Math.max(...[...unitsIn(piece)].map(c => weaknessOf(mastery, c)))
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

// the lines `maxChars` comes to, and how much each holds
const linesIn = (maxChars: number) => {
  const lineChars = Math.min(LINE_CHARS, maxChars);

  return { lineChars, lines: Math.ceil(maxChars / lineChars) };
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
// nor does a piece follow itself, unless it is the only one there is: a pool started over could
// open on the one it had just ended on, and the last line could have room for nothing else.
//
// with a `focus`, the pieces that carry the focus letter and the rest are two pools, and each
// draw takes from the focus letter's with FOCUS_SHARE. each starts over on its own when drawn dry,
// so a rare letter's few words come round again inside one lesson while the rest are still
// unread — the repeats there are the practice.
//
// `decorate` dresses a piece before it is placed, knowing the one placed before it — which is how
// a capital knows a sentence has just ended. it answers with the forms the piece may take, most
// dressed first, and the first that fits is placed: a word with no room for its full stop still
// has room without it. the last form is the barest, so it is the one that decides "too long"
//
// `once` is for pieces that are read rather than drilled: a lesson that ran out of them ends short
// instead of starting over
interface FillOptions {
  once?: boolean;
  focus?: (piece: string) => boolean;
  decorate?: (piece: string, previous: string | undefined) => string[];
}

const fill = (
  pool: string[],
  weights: number[],
  maxChars: number,
  {
    once = false, focus, decorate = piece => [piece],
  }: FillOptions = {},
): string => {
  const { lineChars, lines } = linesIn(maxChars);

  const unused = new Set(pool.keys());
  const aside = new Set<number>();
  const fits = (index: number) => !aside.has(index);

  // without a focus the first is empty, and the rest is the whole pool
  const [focused, others] = _.partition([...pool.keys()], index => focus?.(pool[index]) ?? false);

  const pieces: string[] = [];
  let layout: Layout = { line: 1, used: 0 };
  let last = -1;

  const mayFollow = (index: number) => index !== last || pool.length === 1;

  for (;;) {
    const open = [focused, others]
      .map(stratum => stratum.filter(fits))
      .filter(stratum => stratum.some(mayFollow));

    if (!open.length) {
      break;
    }

    const stratum = open.length > 1 && Math.random() >= FOCUS_SHARE ? open[1] : open[0];

    const isReady = (index: number) => unused.has(index) && mayFollow(index);

    // the last piece starts over with the rest: it may not come next, but it is in the next round
    if (!stratum.some(isReady)) {
      stratum.forEach(index => unused.add(index));
    }

    const available = stratum.filter(isReady);
    const index = available[pickWeighted(available.map(i => weights[i]))];

    let piece: string | undefined;
    let next: Layout | null = null;

    for (const form of decorate(pool[index], pieces.at(-1))) {
      next = place(layout, form, lineChars, lines);

      if (next) {
        piece = form;

        break;
      }
    }

    // a word with no room says the same of every word at least as long, since the room only
    // shrinks — so they go aside together. one at a time, each retry walked the whole list again,
    // and a late level of russian's fifteen hundred words took sixty milliseconds a lesson. a
    // piece of several words wraps between them, so length alone says nothing about it
    if (piece === undefined || !next) {
      const barest = pool[index];

      if (barest.includes(' ')) {
        aside.add(index);
      }
      else {
        pool.forEach((other, i) => {
          if (!other.includes(' ') && other.length >= barest.length) {
            aside.add(i);
          }
        });
      }

      continue;
    }

    unused.delete(index);
    pieces.push(piece);
    layout = next;
    last = index;

    if (once) {
      aside.add(index);
    }
  }

  // a maxChars smaller than the shortest piece in the pool would otherwise answer with nothing
  if (!pieces.length) {
    return pool[0];
  }

  return pieces.join(' ');
};

const corpusOf = (language: LanguageName) => _.find(languages, { name: language });

// the pieces spelled out of these letters and nothing else
const spelledWith = (letters: string[], pieces: string[]) => {
  const allowed = new Set(letters);

  return pieces.filter(piece => [...unitsIn(piece)].every(unit => allowed.has(unit)));
};

// the words this language ships for the mode, kept whole per language so the filter below is
// the only pass that runs per lesson. the marked ones go through the same filter, so a contraction
// turns up once the apostrophe is open and not before
const wordsFor = _.memoize((language: LanguageName) => {
  const corpus = corpusOf(language);

  return [...corpus?.learnWords ?? [], ...corpus?.learnMarkedWords ?? []];
});

export const wordsForLetters = (language: LanguageName, letters: string[]): string[] => (
  spelledWith(letters, wordsFor(language))
);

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

// every two- and three-letter run in the word list, each once, most common first. once per list:
// the words do not change, and every combinations lesson with a focus asks for its joins again
const runsCache = new WeakMap<string[], string[]>();

const runsIn = (words: string[]): string[] => {
  let runs = runsCache.get(words);

  if (!runs) {
    const counts = _.countBy(words.flatMap(word => [2, 3].flatMap(size => (
      _.range(word.length - size + 1).map(i => word.slice(i, i + size))
    ))));

    runs = _.sortBy(Object.keys(counts), run => -counts[run]);
    runsCache.set(words, runs);
  }

  return runs;
};

// two- and three-letter runs out of the word list that carry one of `letters` and nothing still
// locked, most common first. what the lesson after a letter opens falls back on when the
// frequency list has little for it: x is in none of its hundred
const joinsInWords = (words: string[], allowed: Set<string>, letters: string[]): string[] => (
  runsIn(words).filter(run => {
    const units = unitsIn(run);

    return letters.some(letter => units.has(letter)) && [...units].every(c => allowed.has(c));
  })
);

// how many joins of each size a language without a counted list falls back on — the fifty and
// fifty english's list holds
const JOINS_PER_SIZE = 50;

// the joins a language leans on hardest. english's are counted over running text; a language with
// no such count falls back on the letter runs its word list carries most often. that counts across
// words rather than through text, so a rare word weighs as much as a common one — the weaker
// measure, and the one to hand
const commonJoins = (language: LanguageName, words: string[]): string[] => {
  const counted = _.find(languages, { name: language })?.learnCombinations;

  if (counted) {
    return counted;
  }

  const runs = runsIn(words).filter(run => /^\p{L}+$/u.test(run));

  return [2, 3].flatMap(size => runs.filter(run => run.length === size).slice(0, JOINS_PER_SIZE));
};

// what a combinations lesson is drawn from: the language's commonest joins and the layout's
// one-finger pairs, cut to what the level has unlocked. with letters just opened, only the joins
// that carry them — the common ones first, then the word list's
export const combinationsForLetters = (
  language: LanguageName,
  keys: Key[],
  letters: string[],
  opened: string[] = [],
): string[] => {
  const allowed = new Set(letters);
  const words = wordsFor(language);

  const listed = _.uniq([
    ...commonJoins(language, words),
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

// puts the open marks of DRESSING on a word as it is placed: a capital at the start of a sentence —
// the lesson's first word, or the one after a full stop or a question mark — and, where the
// language has a rate for it, now and then anywhere else; and after the word a full stop, a
// question mark or a comma, at most one
const dresser = (
  rates: Record<string, number>,
  letters: string[],
  mastery: LetterMastery[],
  focus: string | null,
) => {
  const rateOf = (unit: string) => {
    if (!letters.includes(unit)) {
      return 0;
    }

    if (unit === focus) {
      return FOCUS_SHARE;
    }

    return Math.min(FOCUS_SHARE, rates[unit] * (1 + WEAKNESS_BOOST * weaknessOf(mastery, unit)));
  };

  // a language with no rate for capitals puts one at a sentence's start and nowhere else, even
  // while Shift is the focus — see german's
  const capitals = CAPITALS in rates ? rateOf(CAPITALS) : 0;

  // the end marks are one draw, so their rates may not add up past 1 — three weak marks, or a weak
  // one beside the focus, would, and then the one checked last went short. the focus keeps its
  // share and the others give way to what is left, in proportion
  const rated = ['.', '?', ','].map(mark => ({ mark, rate: rateOf(mark) }));
  const kept = rated.find(({ mark }) => mark === focus)?.rate ?? 0;
  const others = _.sumBy(rated, ({ mark, rate }) => (mark === focus ? 0 : rate));
  const scale = others > 1 - kept ? (1 - kept) / others : 1;
  const ends = rated.map(({ mark, rate }) => ({
    mark, rate: mark === focus ? rate : rate * scale,
  }));

  // a capital costs no room, so the word without its end mark is the barest it can be
  return (word: string, previous: string | undefined) => {
    const opensSentence = previous === undefined || /[.?]$/.test(previous);
    const capital = letters.includes(CAPITALS) && (opensSentence || Math.random() < capitals);
    const head = capital ? word[0].toUpperCase() + word.slice(1) : word;

    let point = Math.random();

    const end = ends.find(({ rate }) => {
      point -= rate;

      return point < 0;
    });

    return end ? [head + end.mark, head] : [head];
  };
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
  // the scores — and the pool is a few hundred words at most.
  //
  // a mark that sits on a word has no words of its own to give the focus's half to: dressing the
  // words is how it gets its share instead
  const rates = DRESSING[language];

  return fill(pool, pool.map(word => weigh(word, mastery)), maxChars, {
    focus: focus !== null && !(focus in rates) ? word => unitsIn(word).has(focus) : undefined,
    decorate: dresser(rates, letters, mastery, focus),
  });
};

const runOf = (join: string) => _.times(COMBINATION_REPEATS, () => join).join(' ');

// the joins one lesson goes over, taken from each list in turn by `pick` — and only as many as the
// lines hold COMBINATION_ROUNDS runs of. one too long for the room left gives way to a shorter one
const pickJoins = (
  lists: string[][],
  pick: (joins: string[]) => string,
  maxChars: number,
): string[] => {
  const { lineChars, lines } = linesIn(maxChars);
  const picked: string[] = [];

  // a line can end with a gap just short of the widest join, so that much of each is not counted on
  const gap = Math.max(...lists.flat().map(join => join.length));
  let room = (lines * (lineChars - gap)) / COMBINATION_ROUNDS;

  for (;;) {
    const open = lists.map(list => list.filter(join => (
      !picked.includes(join) && (!picked.length || runOf(join).length + 1 <= room)
    )));

    const turn = picked.length % lists.length;
    const from = [...open.slice(turn), ...open.slice(0, turn)].find(list => list.length);

    if (!from) {
      return picked;
    }

    const join = pick(from);

    picked.push(join);
    room -= runOf(join).length + 1;
  }
};

// the joins a run each, round after round and every round in a new order, until the lines are full.
// in rounds rather than drawn one by one, which gave one join six runs and another a single one.
//
// a join does not follow itself, or its two runs would be one long one. and the end of the last
// line, where no run fits whole, takes a shorter one of whichever join fills it best
const inRounds = (joins: string[], maxChars: number): string => {
  const { lineChars, lines } = linesIn(maxChars);
  const typed: string[] = [];
  let layout: Layout = { line: 1, used: 0 };
  let last: string | undefined;

  const mayFollow = (join: string) => join !== last || joins.length === 1;

  const put = (join: string, piece: string): boolean => {
    const next = place(layout, piece, lineChars, lines);

    if (next) {
      typed.push(piece);
      layout = next;
      last = join;
    }

    return next !== null;
  };

  for (let placed = true; placed;) {
    const round = _.shuffle(joins);

    if (!mayFollow(round[0])) {
      round.reverse();
    }

    placed = false;

    for (const join of round) {
      if (mayFollow(join) && put(join, runOf(join))) {
        placed = true;
      }
    }
  }

  const room = lineChars - layout.used;
  const filler = _.minBy(_.shuffle(joins).filter(mayFollow), join => room % (join.length + 1));

  for (let placed = true; filler && placed;) {
    placed = put(filler, filler);
  }

  return typed.join(' ');
};

// each join typed COMBINATION_REPEATS times running — `ed ed ed ed de de de de` — and then again
// later on. half of them carry the focus letter, as half the words do in a lesson of words: the
// frequency list has nothing for x or q, so its joins are taken from the words as well. a lesson
// for letters just opened is made of their joins alone, the commonest of them, shared out between
// the letters if there are two.
//
// a full stop, a comma or a question mark is in no join, nor is a capital until the words that are
// spelled with one are open. a lesson about one of those comes back empty and is dealt as words,
// where the mark has its half, rather than as a drill that leaves out what is going worst
const combinationsLesson: Generator = ({
  language, keys, letters, mastery, opened, maxChars,
}) => {
  const joinsWith = (letter: string) => combinationsForLetters(language, keys, letters, [letter]);

  if (opened.length) {
    const lists = opened.map(joinsWith).filter(list => list.length);

    return lists.length ? inRounds(pickJoins(lists, list => list[0], maxChars), maxChars) : '';
  }

  const focus = focusOf(letters, mastery);
  const focused = focus ? joinsWith(focus) : [];
  const joins = _.uniq([...combinationsForLetters(language, keys, letters), ...focused]);

  if (!joins.length || (focus && !focused.length)) {
    return '';
  }

  const lists = focus ? _.partition(joins, join => unitsIn(join).has(focus)) : [joins];
  const pick = (list: string[]) => list[pickWeighted(list.map(join => weigh(join, mastery)))];

  return inRounds(pickJoins(lists, pick, maxChars), maxChars);
};

// a few passages of the language's prose, drawn by the weak letters in them the way words are. a
// mark turns up in a passage as often as it does in print, so this drills it less than words do —
// and is the nearest a lesson comes to what the typing is for
const proseLesson: Generator = ({
  language, letters, mastery, previous, maxChars,
}) => {
  const pool = spelledWith(letters, corpusOf(language)?.learnPassages ?? [])
    .filter(passage => !previous.includes(passage));

  if (!pool.length) {
    return '';
  }

  const focus = focusOf(letters, mastery);

  return fill(pool, pool.map(passage => weigh(passage, mastery)), maxChars, {
    once: true,
    focus: focus ? passage => unitsIn(passage).has(focus) : undefined,
  });
};

// one text out of the language's own, whole: each is written to carry everything the course
// teaches, which no draw of words can promise
const examLesson: Generator = ({ language, previous }) => (
  _.sample(_.without(corpusOf(language)?.learnExams, previous)) ?? ''
);

// typed over every kind, so a kind added to constants/lessonKinds.ts without a generator here is
// a compile error rather than a lesson that comes back empty
const GENERATORS: Record<LessonKind, Generator> = {
  words: wordsLesson,
  combinations: combinationsLesson,
  prose: proseLesson,
  exam: examLesson,
};

const generateLearnLesson = ({
  kind = 'words', opened = [], previous = '', maxChars = FIRST_CHARS, ...rest
}: LessonOptions): string => GENERATORS[kind]({
  ...rest, opened, previous, maxChars,
});

export default generateLearnLesson;
