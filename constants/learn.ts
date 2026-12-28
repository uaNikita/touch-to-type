// the learn mode's rules. one module, because both halves of the app run them: the
// server recomputes the progress after every lesson, and the browser applies the same
// arithmetic ahead of the answer.
//
// the next letter opens once no more than WEAK_ALLOWED of the open ones are under
// MASTERY_THRESHOLD, and that is the whole progression rule. a letter's score is how reliably it is
// hit and how readily it is reached: accuracy alone cannot tell a finger that knows the way from
// eyes that went looking for the key

import type { Key, LanguageName } from './languages/types';

// stands for every capital. a capital is its letter and Shift at once, and the letter half is
// already scored, so what is left to learn is Shift, one skill whatever the letter
export const CAPITALS = '⇧';

// one letter is not a lesson
export const INITIAL_LETTERS = 5;

// one language's curriculum, and the order *is* it: the first INITIAL_LETTERS are level 1, and
// every level after that opens exactly one more. a mark is a "letter" in this module too, scored,
// saved and opened the same way
export interface Course {
  // most common first
  alphabet: string[];
  // what comes after them: capitals, then the marks the language's prose uses most
  marks: string[];
  order: string[];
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

// the practice catalogue is sentences, so every course ends on capitals and marks. each course
// keeps its own progress: the marks sit on other keys in each layout
export const COURSES: Record<LanguageName, Course> = {
  // by letter frequency. then the full stop and the comma, by far the commonest marks
  english: course('etaoinsrhdlucmfywgpbvkxjqz', [CAPITALS, '.', ',', '\'', '-', '?']),
  // the same measure. ё is the rarest letter in print, since most printed russian writes е in its
  // place. the comma comes before the full stop, as russian sets about two for every one (DRESSING,
  // utils/generateLearnLesson.ts). no apostrophe: no russian layout has a key for it
  russian: course('оеаинтсрвлкмдпуяыьгзбчйхжшюцщэфъё', [CAPITALS, ',', '.', '-', '?']),
  // counted for this course, since the published tables disagree: ten articles of the german
  // wikipedia (720,000 letters) and Kafka's Die Verwandlung (99,000), averaged. ß is the
  // wikipedia's alone, since Kafka writes daß and muß. the comma comes first here too: both
  // counts set more commas than full stops. every noun takes a capital, so the nouns wait
  // for ⇧ (learnMarkedWords.ts)
  german: course('enristadhulgcmobfwkzvpüäöjßyxq', [CAPITALS, ',', '.', '-', '?']),
};

// the marks by the name a visitor reads them by. an id, because a character like `.` cannot be a
// key in constants/i18n, where the dot nests one
export type MarkId = 'capitals' | 'fullStop' | 'comma' | 'apostrophe' | 'hyphen' | 'questionMark';

export const MARK_IDS: Partial<Record<string, MarkId>> = {
  [CAPITALS]: 'capitals',
  '.': 'fullStop',
  ',': 'comma',
  '\'': 'apostrophe',
  '-': 'hyphen',
  '?': 'questionMark',
};

// a capital is its letter and Shift together, and scores both
export const unitsOf = (character: string): string[] => {
  const lower = character.toLowerCase();

  return lower === character ? [character] : [lower, CAPITALS];
};

// a letter as a keycap draws it. ß stays itself: its upper case is two letters, SS, and
// Shift on its key types ?
export const capitalOf = (character: string): string => {
  const upper = character.toUpperCase();

  return upper.length === 1 ? upper : character;
};

// what a letter has to reach, out of 100, before it stops holding the level back
export const MASTERY_THRESHOLD = 85;

// how many open letters may still be under the threshold when the next one opens. none would let
// one slow letter hold the whole course while the lessons went over letters already known.
//
// why not more: several things learnt at once slow each other down, and nobody has measured by
// how much for a key. in a simulated climb one is quicker than none while an extra letter costs
// the others less than about a fifth of their pace; past one there is little left to gain. small
// sets of words are learnt sooner and large ones kept longer (Zhi et al., 2023), which is the
// other reason it is not none.
//
// the copy says this number in words, "no more than one": `progress` and the steadyFirst tip in
// constants/i18n, and /help
export const WEAK_ALLOWED = 1;

// how much of the new lesson's accuracy replaces what came before it. high enough that a bad run
// shows at once, low enough that one shaky lesson does not undo a week
const RECENCY_WEIGHT = 0.4;

// how many touches of a letter one lesson needs to move its accuracy, or timings its reach, by the
// whole of RECENCY_WEIGHT; fewer move it by that share. otherwise one slip on the single x of a
// lesson would sink x under the threshold
export const LESSON_EVIDENCE = 10;

// how long reaching a letter may take before the time starts to cost its score: over it the score
// falls in proportion, so a letter reached in a second keeps half. a visitor who looks for every
// key can type a lesson without one miss, and of speed and accuracy only speed is measured reliably
// (L. J. West, Implications of Research for Teaching Typewriting, 1974).
//
// 500 ms is about 24 words a minute, and with the threshold above a letter passes at up to about
// 590 ms typed clean: the pace of a finger that knows where it is going, not a race
export const REACH_TARGET_MS = 500;

// the most one timed reach may count for. time has no top the way accuracy does, so a single pause
// mid-word would sink the letter it landed on. capped, it adds at most 20 ms. it decides nothing
// for a letter that is slow every time: a second for every reach is a score of 50
export const REACH_CEILING_MS = 2 * REACH_TARGET_MS;

// how many touches a letter needs before its accuracy counts in full. without it a letter typed
// correctly twice would sit at 100 and open the next level on the spot. a hundred is about five
// lessons per letter, rare or common, because every lesson gives half its room or more to the
// letters under the threshold; at twenty, the one lesson that opens a letter would pass it too
export const MASTERY_SAMPLES = 100;

// what the mode knows about one letter. `accuracy` is the recency-weighted share of touches that
// landed, 0..1; `ms` is the recency-weighted time of a timed reach, over `timed` of them, and 0
// until there is one; `mastery` is the two scaled by confidence, 0..100. the score is what the
// visitor reads, and the rest is what the next lesson is folded into
export interface LetterMastery {
  character: string;
  typed: number;
  mistakes: number;
  accuracy: number;
  timed: number;
  ms: number;
  mastery: number;
}

// one lesson's touches on a letter, which is all the client ever sends. `timed` is how many of them
// timed the reach and `totalMs` what those took together (see `reachTime` in
// store/slices/modes/learn.ts). both are absent from a lesson that times nothing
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
  // whether the course's exam has been passed. missing from a progress saved before there was
  // one, which reads as not yet
  finished?: boolean;
}

// switching layouts is switching courses, and the one left behind waits where it was
export type ProgressByLanguage = Record<LanguageName, LearnProgress>;

// in curriculum order
export const lettersForLevel = (level: number, language: LanguageName): string[] => {
  const { order, maxLevel } = COURSES[language];

  return order.slice(0, INITIAL_LETTERS + Math.max(0, Math.min(level, maxLevel) - 1));
};

// the one the next level would add, or null at the end of the curriculum
export const nextLetter = (level: number, language: LanguageName): string | null => (
  COURSES[language].order[INITIAL_LETTERS + level - 1] ?? null
);

// a letter not timed yet is taken to be at the target, so its first couple of timings move it only
// as far as a lesson's evidence allows. `timed` is missing altogether from a score saved before
// speed counted, which reads the same
const reachOf = ({ timed, ms }: Pick<LetterMastery, 'timed' | 'ms'>): number => (
  timed ? ms : REACH_TARGET_MS
);

const scoreFor = (accuracy: number, typed: number, reach: number) => Math.round(
  100 * accuracy * Math.min(1, typed / MASTERY_SAMPLES) * Math.min(1, REACH_TARGET_MS / reach),
);

// a share kept to four places, which moves a score by less than a hundredth of a point
const toFourPlaces = (share: number) => Math.round(share * 10_000) / 10_000;

// a saved score is only worked out again when a lesson carries its letter, so one saved under older
// rules would stay as it was until then. both doors a saved progress comes in by, the database and
// the browser's own copy, call this, so a change to the rules is in force from the next page
export const rescore = (letters: LetterMastery[]): LetterMastery[] => letters.map(letter => {
  const accuracy = toFourPlaces(letter.accuracy);

  return { ...letter, accuracy, mastery: scoreFor(accuracy, letter.typed, reachOf(letter)) };
});

// whether no key of this layout types the character alone: a capital, or a mark like ? that sits
// over another key. such a keystroke takes both hands, so it is never timed (`reachTime` in
// store/slices/modes/learn.ts)
export const takesShift = (keys: Key[], character: string): boolean => (
  !keys.some(({ key }) => key === character)
  && keys.some(({ shiftKey }) => shiftKey === character)
);

export const masteryOf = (letters: LetterMastery[], character: string): number => (
  letters.find(letter => letter.character === character)?.mastery ?? 0
);

// whether a character is one the visitor can find without being shown: every unit it asks for has
// passed the threshold. a thumb finds the space bar without looking, so a space always is. what the
// curriculum does not teach never is, since nothing has measured it
export const isKnown = (letters: LetterMastery[], character: string): boolean => (
  character === ' '
  || unitsOf(character).every(unit => masteryOf(letters, unit) >= MASTERY_THRESHOLD)
);

// the ones still under the threshold, whatever keeps them there: misses, slow reaches, or only too
// few touches yet
export const weakOf = (characters: string[], letters: LetterMastery[]): string[] => (
  characters.filter(character => masteryOf(letters, character) < MASTERY_THRESHOLD)
);

const opensNext = ({ level, letters }: LearnProgress, language: LanguageName): boolean => (
  weakOf(lettersForLevel(level, language), letters).length <= WEAK_ALLOWED
);

// a level is never taken back: a letter slipping under the threshold should mean the next lessons
// drill it, not that the letter it opened disappears from under the visitor
const levelAfter = (progress: LearnProgress, language: LanguageName): number => {
  let { level } = progress;

  while (level < COURSES[language].maxLevel && opensNext({ ...progress, level }, language)) {
    level += 1;
  }

  return level;
};

// a saved progress as it is read: every score worked out again, and the level with them, since a
// rule change can be all the next letter was waiting for
export const rescoreProgress = (progress: LearnProgress, language: LanguageName): LearnProgress => {
  const letters = rescore(progress.letters);

  return { ...progress, letters, level: levelAfter({ ...progress, letters }, language) };
};

// the most an integer column holds. a count past it fails the insert, and the whole carry with it
const COLUMN_MAX = 2 ** 31 - 1;

const isCount = (value: unknown, most = COLUMN_MAX): value is number => (
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= most
);

// a letter a browser kept, if this course could have scored it. the reach has no ceiling here,
// because scores saved before REACH_CEILING_MS can be slower than it. the score itself is not read:
// `rescore` works it out again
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
// copy is the visitor's own to edit, so it is checked as a lesson's tally is: a level the course
// has, letters it could have scored, and the exam passed only at the level that deals it. a letter
// that fails stays behind and the rest come
export const keptCourse = (kept: unknown, language: LanguageName): LearnProgress | null => {
  if (typeof kept !== 'object' || kept === null) {
    return null;
  }

  const { level, finished, letters } = kept as Record<keyof LearnProgress, unknown>;

  if (!isCount(level) || level < 1) {
    return null;
  }

  const valid = (Array.isArray(letters) ? letters : []).filter(isKeptLetter(language));

  // the first of two copies wins
  const unique = valid.filter((letter, index) => (
    valid.findIndex(({ character }) => character === letter.character) === index
  ));

  const { maxLevel } = COURSES[language];
  const at = Math.min(level, maxLevel);

  // where an account that never opened the course already is
  if (at === 1 && !unique.length) {
    return null;
  }

  return rescoreProgress({
    level: at,
    finished: finished === true && at === maxLevel,
    letters: unique,
  }, language);
};

// what the exam asks for. the letters' own threshold lets a miss in seven through, and at that rate
// a sentence still holds several; 95 is where /help's scale starts calling accuracy good. the time
// is the letters' target without the margin their threshold leaves
export const EXAM_ACCURACY = 95;
export const EXAM_REACH_MS = REACH_TARGET_MS;

// in the figures it is judged by. `ms` is null when nothing in it was timed
export interface ExamResult {
  accuracy: number;
  ms: number | null;
  passed: boolean;
}

// the last level only says everything is open. the course is over when every unit is past the
// threshold and they hold up together, in words, with the board blank. a unit the exam knocks back
// under the threshold is drilled first, and then the exam comes round again
export const isExamDue = (progress: LearnProgress, language: LanguageName): boolean => {
  const { order, maxLevel } = COURSES[language];

  return !progress.finished
    && progress.level >= maxLevel
    && !weakOf(order, progress.letters).length;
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

  // a letter met for the first time takes the lesson's own accuracy rather than easing towards it
  // from a number nobody earned
  const weight = RECENCY_WEIGHT * Math.min(1, tally.typed / LESSON_EVIDENCE);

  const accuracy = toFourPlaces(previous
    ? previous.accuracy * (1 - weight) + lessonAccuracy * weight
    : lessonAccuracy);

  // the reach moves the same way, except that a first timing eases in from the target (`reachOf`)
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

// the whole progression step: fold a finished lesson's touches into the scores, then open whatever
// that finished. `exam` says the lesson was one, and it counts only if one was due. pure, so the
// server and the browser cannot disagree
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
