// the learn mode's rules, in one file, because both halves of the app have to agree on them:
// the server owns the progress and recomputes it after every lesson, and the browser applies
// the same arithmetic optimistically so the bar moves before the request lands. one module
// rather than two implementations that drift.
//
// this is deliberately small. the next letter opens once no more than WEAK_ALLOWED of the open
// ones are under MASTERY_THRESHOLD, and that is the whole progression rule — no keystroke quotas.
// a letter's score is how reliably it is hit and how readily it is reached: accuracy alone cannot
// tell a finger that knows the way from eyes that went looking for the key.

import type { Key, LanguageName } from './languages/types';

// what stands for every capital in the curriculum. a capital is its letter and Shift at once, and
// the letter half is already scored — what is left to learn is Shift, which is one skill whatever
// the letter: the little finger of the other hand, down before the key and up after it
export const CAPITALS = '⇧';

// how many letters the first level starts with. one letter is not a lesson
export const INITIAL_LETTERS = 5;

// one language's curriculum, and the order *is* it: the first INITIAL_LETTERS are level 1, and
// every level after that unlocks exactly one more. past the alphabet, a "letter" in this module is
// one of the marks — they are scored, saved and unlocked exactly the way letters are, so nothing
// here tells them apart
export interface Course {
  // the letters, most common first
  alphabet: string[];
  // what comes after them: capitals, then the marks the language's prose uses most
  marks: string[];
  order: string[];
  // the last level, where everything is unlocked
  maxLevel: number;
  // the level that opens the alphabet's last letter, where the marks begin
  alphabetLevel: number;
}

const course = (alphabet: string, marks: string[]): Course => {
  const letters = [...alphabet];
  const order = [...letters, ...marks];

  return {
    alphabet: letters,
    marks,
    order,
    maxLevel: order.length - INITIAL_LETTERS + 1,
    alphabetLevel: letters.length - INITIAL_LETTERS + 1,
  };
};

// a visitor who can only type lowercase letters cannot type a sentence, and the practice catalogue
// is sentences, so both courses end on capitals and marks. each language's progress is its own: a
// russian letter says nothing about an english one, and the marks sit on other keys in each layout
export const COURSES: Record<LanguageName, Course> = {
  // letter frequency, most common first. then the full stop and the comma, by far the commonest
  // marks, then the apostrophe, the hyphen and the question mark
  english: course('etaoinsrhdlucmfywgpbvkxjqz', [CAPITALS, '.', ',', '\'', '-', '?']),
  // the same measure. ё comes last because it is the rarest letter in print: most printed russian
  // writes е in its place, though the letter has a key of its own. the comma comes before the full
  // stop, since russian sets about two for every one (DRESSING, utils/generateLearnLesson.ts), and
  // there is no apostrophe: russian has no use for one, and no russian layout has a key for it
  russian: course('оеаинтсрвлкмдпуяыьгзбчйхжшюцщэфъё', [CAPITALS, ',', '.', '-', '?']),
  // counted for this course, since the published tables disagree and few name their text: ten
  // articles of the german wikipedia (720,000 letters) and Kafka's Die Verwandlung (99,000),
  // averaged — except ß, which is the wikipedia's alone, since Kafka writes daß and muß. the
  // comma comes first as in russian: both counts set more commas than full stops. no apostrophe,
  // which german prose all but never sets. capitals matter more here than in either other course,
  // since every noun takes one — and so the nouns wait for ⇧ (learnMarkedWords.ts)
  german: course('enristadhulgcmobfwkzvpüäöjßyxq', [CAPITALS, ',', '.', '-', '?']),
};

// the marks either course teaches, by the name a visitor reads them by wherever the character
// alone would not say enough. the name is `marks.<id>` in constants/i18n, since a character like
// `.` cannot be a key there — the dot is what nests one
export type MarkId = 'capitals' | 'fullStop' | 'comma' | 'apostrophe' | 'hyphen' | 'questionMark';

export const MARK_IDS: Partial<Record<string, MarkId>> = {
  [CAPITALS]: 'capitals',
  '.': 'fullStop',
  ',': 'comma',
  '\'': 'apostrophe',
  '-': 'hyphen',
  '?': 'questionMark',
};

// what typing a character asks of the curriculum: a capital is its letter and Shift together, and
// scores both. anything else is itself
export const unitsOf = (character: string): string[] => {
  const lower = character.toLowerCase();

  return lower === character ? [character] : [lower, CAPITALS];
};

// a letter as a keycap draws it. ß is drawn as itself: its upper case is two letters, SS, and
// Shift on its key types ? rather than a capital
export const capitalOf = (character: string): string => {
  const upper = character.toUpperCase();

  return upper.length === 1 ? upper : character;
};

// what a letter has to reach, out of 100, before it stops holding the level back. it was 80, and
// a letter missed one time in five is not one a visitor knows yet
export const MASTERY_THRESHOLD = 85;

// how many open letters may still be under the threshold when the next one opens. it was none, so
// one slow letter held the whole course while the lessons went over letters already known. with
// one allowed there are two being learnt at a time.
//
// why not more: several things learnt at once slow each other down, and nobody has measured by how
// much for a key. in a simulated climb one is quicker than none while an extra letter costs the
// others less than about a fifth of their pace; past one there is little left to gain, and more to
// lose if it costs more. small sets of words are learnt sooner and large ones kept longer (Zhi et
// al., 2023), which is the other reason it is not none.
//
// the copy says this number in words, "no more than one": `progress` and the steadyFirst tip in
// constants/i18n, and /help
export const WEAK_ALLOWED = 1;

// how much of the new lesson's accuracy replaces what came before it. high enough that a bad
// run shows immediately, low enough that one shaky lesson does not undo a week — and it is
// what lets a visitor recover from old mistakes rather than carrying them forever
const RECENCY_WEIGHT = 0.4;

// how many touches of a letter one lesson needs to move its accuracy — or timings, its reach — by
// the whole of RECENCY_WEIGHT; fewer move it by that share. a lesson with a single x in it is one
// keystroke of evidence, and when it moved the score as far as forty did, one slip there sank x
// under the threshold and held the level for no reason the visitor could see
export const LESSON_EVIDENCE = 10;

// how long reaching a letter may take before the time starts to cost its score: under it the
// reach counts in full, over it the score falls in proportion — a letter reached in a second keeps
// half. a visitor who looks for every key can type a lesson without one miss, so accuracy alone
// let them through; speed and accuracy are separate skills, and of the two only speed is measured
// reliably (L. J. West, Implications of Research for Teaching Typewriting, 1974).
//
// 500 ms is about 24 words a minute, and with the threshold above a letter passes at up to about
// 590 ms typed clean, or 560 at 95% — the pace of a finger that knows where it is going, not a race
export const REACH_TARGET_MS = 500;

// the most one timed reach may count for. time has no top the way accuracy does — one keystroke
// can be ten times the target where one miss is at most one — so a single pause mid-word, damped
// to a twenty-fifth by LESSON_EVIDENCE, still put 176 ms on the letter it landed on and sank it.
// a second keeps that keystroke at half its score, which is still plainly slow, and a pause now
// adds at most 20 ms. it decides nothing for a letter that is slow every time: a second for every
// reach is a score of 50, nowhere near the threshold
export const REACH_CEILING_MS = 2 * REACH_TARGET_MS;

// how many touches a letter needs before its accuracy counts in full. without this a letter
// typed correctly twice would sit at 100 and unlock the next level on the spot; with it, the
// score eases in. it was 20, which the lesson that opens a letter — forty-odd touches of it —
// passed in one go, so an accurate visitor went from level 2 to 22 in twenty-one lessons. a
// hundred is about five lessons of real practice per letter, rare or common, because every lesson
// gives half its room to the weakest letter (utils/generateLearnLesson.ts)
export const MASTERY_SAMPLES = 100;

// how much more often a word carrying a weak letter is drawn, inside each half of the lesson: the
// focus letter's half and the rest. it is what spreads the rest towards the second-weakest
export const WEAKNESS_BOOST = 4;

// what the mode knows about one letter. `accuracy` is the recency-weighted share of touches
// that landed, 0..1; `ms` is the recency-weighted time a timed reach took, over `timed` of them,
// and 0 until there is one; `mastery` is the two scaled by confidence and rounded to the 0..100
// the interface shows. all are kept: the score is what the visitor reads, the rest is what the
// next lesson is folded into
export interface LetterMastery {
  character: string;
  typed: number;
  mistakes: number;
  accuracy: number;
  timed: number;
  ms: number;
  mastery: number;
}

// one lesson's worth of touches on a letter, which is all the client ever sends. `timed` is how
// many of them timed the reach and `totalMs` what those took together — see `reachTime` in
// store/slices/modes/learn.ts for which touches can. both are optional because a lesson that
// times nothing, a drill, has nothing to say about them
export interface LetterTally {
  character: string;
  typed: number;
  mistakes: number;
  timed?: number;
  totalMs?: number;
}

export interface LearnProgress {
  level: number;
  letters: LetterMastery[];
  // whether the course's exam has been passed, which nothing takes back but the visitor starting
  // the course over. missing from a progress saved before there was one, which reads as not yet
  finished?: boolean;
}

// a visitor's progress in every course, which is how it is kept: switching layouts is switching
// courses, and the one left behind waits where it was
export type ProgressByLanguage = Record<LanguageName, LearnProgress>;

// the letters a level has unlocked, in curriculum order
export const lettersForLevel = (level: number, language: LanguageName): string[] => {
  const { order, maxLevel } = COURSES[language];

  return order.slice(0, INITIAL_LETTERS + Math.max(0, Math.min(level, maxLevel) - 1));
};

// the one the level about to be reached would add, or null at the end of the curriculum
export const nextLetter = (level: number, language: LanguageName): string | null => (
  COURSES[language].order[INITIAL_LETTERS + level - 1] ?? null
);

// a letter not timed yet is taken to be at the target until it is shown otherwise: so the first
// couple of timings of a rare letter move it only as far as a lesson's evidence allows, and a
// score saved before speed counted keeps its value until its letter comes round. `timed` is
// missing altogether from a cookie written before then, which reads the same
const reachOf = ({ timed, ms }: Pick<LetterMastery, 'timed' | 'ms'>): number => (
  timed ? ms : REACH_TARGET_MS
);

const scoreFor = (accuracy: number, typed: number, reach: number) => Math.round(
  100 * accuracy * Math.min(1, typed / MASTERY_SAMPLES) * Math.min(1, REACH_TARGET_MS / reach),
);

// a share kept to four places, which moves a score by less than a hundredth of a point
const toFourPlaces = (share: number) => Math.round(share * 10_000) / 10_000;

// a saved score is worked out again only when a lesson carries its letter, so one saved under
// older rules would stay as it was until then. this re-derives every score from what it is
// computed from, and both doors a saved progress comes in by — the database and the cookie —
// call it, so a change to the rules is in force from the next page rather than letter by letter.
// an accuracy saved before it was rounded is rounded here, so the cookie shrinks the next time
// it is written rather than letter by letter
export const rescore = (letters: LetterMastery[]): LetterMastery[] => letters.map(letter => {
  const accuracy = toFourPlaces(letter.accuracy);

  return { ...letter, accuracy, mastery: scoreFor(accuracy, letter.typed, reachOf(letter)) };
});

// whether a character takes Shift on this layout: no key types it alone and one types it shifted —
// a capital, or a mark like ? that sits over another key. such a keystroke takes both hands, so it
// is never timed (see `reachTime` in store/slices/modes/learn.ts)
export const takesShift = (keys: Key[], character: string): boolean => (
  !keys.some(({ key }) => key === character)
  && keys.some(({ shiftKey }) => shiftKey === character)
);

export const masteryOf = (letters: LetterMastery[], character: string): number => (
  letters.find(letter => letter.character === character)?.mastery ?? 0
);

// whether a character is one the visitor can find without being shown: every unit it asks for has
// passed the threshold, which the reach is part of. a space is known to everybody, a first visit
// included, since a thumb finds the bar without looking (/help and the setting's hint say so too).
// nothing the curriculum does not teach — a digit, a semicolon — ever is: nothing has measured it
export const isKnown = (letters: LetterMastery[], character: string): boolean => (
  character === ' '
  || unitsOf(character).every(unit => masteryOf(letters, unit) >= MASTERY_THRESHOLD)
);

const opensNext = ({ level, letters }: LearnProgress, language: LanguageName): boolean => {
  const weak = lettersForLevel(level, language).filter(
    character => masteryOf(letters, character) < MASTERY_THRESHOLD,
  );

  return weak.length <= WEAK_ALLOWED;
};

// a level is never taken back. mastery moves in both directions — that is the point of
// weighting recent lessons — and a letter slipping under the threshold should mean the next
// lessons drill it, not that the letter it unlocked disappears from under the visitor
const levelAfter = (progress: LearnProgress, language: LanguageName): number => {
  let { level } = progress;

  while (level < COURSES[language].maxLevel && opensNext({ ...progress, level }, language)) {
    level += 1;
  }

  return level;
};

// a saved progress as it is read: every score worked out again (see `rescore`), and the level
// with them. a rule change can be all the next letter was waiting for, and it would otherwise stay
// shut until a lesson comes round
export const rescoreProgress = (progress: LearnProgress, language: LanguageName): LearnProgress => {
  const letters = rescore(progress.letters);

  return { ...progress, letters, level: levelAfter({ ...progress, letters }, language) };
};

// the most an integer column holds. a count past it fails the insert, and the whole carry with it
const COLUMN_MAX = 2 ** 31 - 1;

const isCount = (value: unknown, most = COLUMN_MAX): value is number => (
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= most
);

// a letter a browser kept, if this course could have scored it: a unit the course teaches, no more
// missed than typed, no more timed than landed, and a share between none and all. the reach has no
// ceiling here, because scores saved before REACH_CEILING_MS can be slower than it, and a slow
// reach only sinks its own letter. the score itself is not read: `rescore` works it out again
const isKeptLetter = (language: LanguageName) => (letter: unknown): letter is LetterMastery => {
  if (typeof letter !== 'object' || letter === null) {
    return false;
  }

  const {
    character, typed, mistakes, accuracy, timed = 0, ms = 0,
  } = letter as Partial<LetterMastery>;

  return typeof character === 'string'
    && COURSES[language].order.includes(character)
    && isCount(typed)
    && isCount(mistakes, typed)
    && typeof accuracy === 'number'
    && accuracy >= 0
    && accuracy <= 1
    && isCount(timed, typed - mistakes)
    && isCount(ms);
};

// a course a browser kept, as an account may take it, or null when there is nothing to take. the
// copy is the visitor's own to edit, so it is checked the way a lesson's tally is: a level the
// course has (anything past the last is the last), letters it could have scored, and the exam
// passed only at the level that deals it. a letter that fails stays behind and the rest come, and
// every score is worked out again, as at every other door a saved progress comes in by
export const keptCourse = (kept: unknown, language: LanguageName): LearnProgress | null => {
  if (typeof kept !== 'object' || kept === null) {
    return null;
  }

  const { level, finished, letters } = kept as Record<keyof LearnProgress, unknown>;

  if (!isCount(level) || level < 1) {
    return null;
  }

  const valid = (Array.isArray(letters) ? letters : []).filter(isKeptLetter(language));

  // one row per letter: the first of two copies wins
  const unique = valid.filter((letter, index) => (
    valid.findIndex(({ character }) => character === letter.character) === index
  ));

  const { maxLevel } = COURSES[language];
  const at = Math.min(level, maxLevel);

  // exactly where an account that never opened the course already is
  if (at === 1 && !unique.length) {
    return null;
  }

  return rescoreProgress({
    level: at,
    finished: finished === true && at === maxLevel,
    letters: unique,
  }, language);
};

// what the exam asks for. the letters' own threshold lets a miss in seven through, and at that
// rate a sentence still holds several: 95 is where /help's scale starts calling accuracy good. the
// time is the letters' target without the margin their threshold leaves
export const EXAM_ACCURACY = 95;
export const EXAM_REACH_MS = REACH_TARGET_MS;

// how an exam went, in the figures it is judged by. `ms` is null when nothing in it was timed
export interface ExamResult {
  accuracy: number;
  ms: number | null;
  passed: boolean;
}

// the last level only says everything is open. the course is over when every unit of it is past
// the threshold and they hold up together, in words, with the board blank — so that is when the
// exam is dealt, in place of the next lesson. a unit it knocks back under the threshold is drilled
// first, and then the exam comes round again
export const isExamDue = (progress: LearnProgress, language: LanguageName): boolean => {
  const { order, maxLevel } = COURSES[language];

  return !progress.finished
    && progress.level >= maxLevel
    && order.every(unit => masteryOf(progress.letters, unit) >= MASTERY_THRESHOLD);
};

// rounded before it is judged, so that the figure shown is the figure that decided
export const examResult = (tallies: LetterTally[]): ExamResult => {
  const total = (field: 'typed' | 'mistakes' | 'timed' | 'totalMs') => tallies.reduce(
    (sum, tally) => sum + (tally[field] ?? 0),
    0,
  );

  const typed = total('typed');
  const timed = total('timed');

  const accuracy = typed ? Math.round((100 * (typed - total('mistakes'))) / typed) : 0;
  const ms = timed ? Math.round(total('totalMs') / timed) : null;

  return {
    accuracy,
    ms,
    passed: accuracy >= EXAM_ACCURACY && ms !== null && ms <= EXAM_REACH_MS,
  };
};

const foldTally = (previous: LetterMastery | undefined, tally: LetterTally): LetterMastery => {
  const typed = (previous?.typed ?? 0) + tally.typed;
  const mistakes = (previous?.mistakes ?? 0) + tally.mistakes;

  const lessonAccuracy = tally.typed
    ? (tally.typed - tally.mistakes) / tally.typed
    : previous?.accuracy ?? 1;

  // a letter met for the first time takes the lesson's own accuracy rather than easing
  // towards it from a number nobody earned
  const weight = RECENCY_WEIGHT * Math.min(1, tally.typed / LESSON_EVIDENCE);

  // rounded, since the cookie carries every letter of every course: sixteen digits of it on each
  // took two courses to within a few hundred bytes of the 4 kB a browser keeps
  const accuracy = toFourPlaces(previous
    ? previous.accuracy * (1 - weight) + lessonAccuracy * weight
    : lessonAccuracy);

  // the reach moves the same way, except that a first timing eases in from the target rather
  // than standing alone — see `reachOf`. rounded, since nobody reads a fraction of a millisecond
  // and the cookie has to carry it
  const lessonTimed = tally.timed ?? 0;
  const timed = (previous?.timed ?? 0) + lessonTimed;
  const reachWeight = RECENCY_WEIGHT * Math.min(1, lessonTimed / LESSON_EVIDENCE);

  const ms = lessonTimed
    ? Math.round(reachOf(previous ?? { timed: 0, ms: 0 }) * (1 - reachWeight)
      + ((tally.totalMs ?? 0) / lessonTimed) * reachWeight)
    : previous?.ms ?? 0;

  return {
    character: tally.character,
    typed,
    mistakes,
    accuracy,
    timed,
    ms,
    mastery: scoreFor(accuracy, typed, reachOf({ timed, ms })),
  };
};

// the whole progression step: fold a finished lesson's touches into the scores, then unlock
// whatever that finished. `exam` says the lesson was one, and it counts only if one was due — the
// server is told which lesson it was and works out for itself what it was worth. pure, so the
// server can persist the result and the browser can show it without either having to ask the
// other what the rules are
export const applyLesson = (
  progress: LearnProgress,
  tallies: LetterTally[],
  language: LanguageName,
  exam = false,
): LearnProgress => {
  const letters = [...progress.letters];

  tallies.forEach(tally => {
    const index = letters.findIndex(letter => letter.character === tally.character);
    const folded = foldTally(index === -1 ? undefined : letters[index], tally);

    if (index === -1) {
      letters.push(folded);
    }
    else {
      letters[index] = folded;
    }
  });

  const next = { ...progress, letters };

  if (exam && isExamDue(progress, language) && examResult(tallies).passed) {
    next.finished = true;
  }

  return { ...next, level: levelAfter(next, language) };
};
