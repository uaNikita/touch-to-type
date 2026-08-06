// the learn mode's rules, in one file, because both halves of the app have to agree on them:
// the server owns the progress and recomputes it after every lesson, and the browser applies
// the same arithmetic optimistically so the bar moves before the request lands. one module
// rather than two implementations that drift.
//
// this is deliberately small. a level is complete when every letter it has unlocked reaches
// MASTERY_THRESHOLD, and that is the whole progression rule — no keystroke quotas, and nothing
// keyed off typing speed, which says more about the visitor than about what they have learned.

// english letter frequency, most common first. the order *is* the curriculum: the first
// INITIAL_LETTERS of it are level 1, and every level after that unlocks exactly one more
export const LETTER_ORDER = 'etaoinsrhdlucmfywgpbvkxjqz'.split('');

// how many letters the first level starts with. one letter is not a lesson
export const INITIAL_LETTERS = 5;

// the last level, where every letter is unlocked
export const MAX_LEVEL = LETTER_ORDER.length - INITIAL_LETTERS + 1;

// what a letter has to reach, out of 100, before it stops holding the level back
export const MASTERY_THRESHOLD = 80;

// how much of the new lesson's accuracy replaces what came before it. high enough that a bad
// run shows immediately, low enough that one shaky lesson does not undo a week — and it is
// what lets a visitor recover from old mistakes rather than carrying them forever
export const RECENCY_WEIGHT = 0.4;

// how many touches a letter needs before its accuracy counts in full. without this a letter
// typed correctly twice would sit at 100 and unlock the next level on the spot; with it, the
// score eases in. it is a confidence factor, not a quota — 20 touches is a lesson or two
export const MASTERY_SAMPLES = 20;

// how much more often a word carrying a weak letter is drawn. the weakest letter in the set
// ends up roughly WEAKNESS_BOOST+1 times as likely to appear as a mastered one
export const WEAKNESS_BOOST = 4;

// what the mode knows about one letter. `accuracy` is the recency-weighted share of touches
// that landed, 0..1, and `mastery` is that scaled by confidence and rounded to the 0..100 the
// interface shows. both are kept: the score is what the visitor reads, the accuracy is what
// the next lesson is folded into
export interface LetterMastery {
  character: string;
  typed: number;
  mistakes: number;
  accuracy: number;
  mastery: number;
}

// one lesson's worth of touches on a letter, which is all the client ever sends
export interface LetterTally {
  character: string;
  typed: number;
  mistakes: number;
}

// how a finished lesson went, which is what the page reports back. these are not progress —
// nothing here unlocks anything, and mastery is worked out from the tally above. they exist so
// the visitor can see one lesson against the last one
export interface LessonMetrics {
  // words per minute, a word being five characters — the convention every typing test uses,
  // and why this is not the `cpm` the other modes read out
  wpm: number;
  accuracy: number;
  score: number;
}

// what one lesson counted, spaces included: the metrics are about the keystrokes, where the
// mastery tally is about the letters
export interface LessonRun {
  typed: number;
  mistakes: number;
  ms: number;
}

// accuracy is cubed, so 90% is worth ~73% of the score and 80% barely half. that is the whole
// editorial position of the number: in a tutor, typing fast and wrong is not an achievement.
// the `words` factor is what makes a longer lesson worth more than a short one
export const scoreOf = (words: number, wpm: number, accuracy: number): number => (
  Math.round(words * wpm * (accuracy / 100) ** 3)
);

export const metricsOf = ({ typed, mistakes, ms }: LessonRun): LessonMetrics => {
  const words = typed / 5;

  // a run with no elapsed time is not infinitely fast: it is a run nobody typed
  const wpm = ms > 0 ? words / (ms / 60_000) : 0;
  const accuracy = typed > 0 ? ((typed - mistakes) / typed) * 100 : 100;

  return {
    wpm,
    accuracy,
    score: scoreOf(words, wpm, accuracy),
  };
};

export interface LearnProgress {
  level: number;
  letters: LetterMastery[];
}

// the letters a level has unlocked, in curriculum order
export const lettersForLevel = (level: number): string[] => (
  LETTER_ORDER.slice(0, INITIAL_LETTERS + Math.max(0, Math.min(level, MAX_LEVEL) - 1))
);

// the one the level about to be reached would add, or null at the end of the curriculum
export const nextLetter = (level: number): string | null => (
  LETTER_ORDER[INITIAL_LETTERS + level - 1] ?? null
);

const scoreFor = (accuracy: number, typed: number) => Math.round(
  100 * accuracy * Math.min(1, typed / MASTERY_SAMPLES),
);

export const masteryOf = (letters: LetterMastery[], character: string): number => (
  letters.find(letter => letter.character === character)?.mastery ?? 0
);

// how far the current level has come, 0..100. every unlocked letter counts equally and a
// letter past the threshold counts as done rather than as extra credit — otherwise one
// letter at 100 would paper over another at 20
export const levelProgress = ({ level, letters }: LearnProgress): number => {
  const unlocked = lettersForLevel(level);

  if (!unlocked.length) {
    return 0;
  }

  const total = unlocked.reduce(
    (sum, character) => sum + Math.min(masteryOf(letters, character), MASTERY_THRESHOLD),
    0,
  );

  return Math.round((total / (unlocked.length * MASTERY_THRESHOLD)) * 100);
};

const isComplete = (progress: LearnProgress) => (
  lettersForLevel(progress.level).every(
    character => masteryOf(progress.letters, character) >= MASTERY_THRESHOLD,
  )
);

// a level is never taken back. mastery moves in both directions — that is the point of
// weighting recent lessons — and a letter slipping under the threshold should mean the next
// lessons drill it, not that the letter it unlocked disappears from under the visitor
const levelAfter = (progress: LearnProgress): number => {
  let { level } = progress;

  while (level < MAX_LEVEL && isComplete({ ...progress, level })) {
    level += 1;
  }

  return level;
};

const foldTally = (previous: LetterMastery | undefined, tally: LetterTally): LetterMastery => {
  const typed = (previous?.typed ?? 0) + tally.typed;
  const mistakes = (previous?.mistakes ?? 0) + tally.mistakes;

  const lessonAccuracy = tally.typed
    ? (tally.typed - tally.mistakes) / tally.typed
    : previous?.accuracy ?? 1;

  // a letter met for the first time takes the lesson's own accuracy rather than easing
  // towards it from a number nobody earned
  const accuracy = previous
    ? previous.accuracy * (1 - RECENCY_WEIGHT) + lessonAccuracy * RECENCY_WEIGHT
    : lessonAccuracy;

  return {
    character: tally.character,
    typed,
    mistakes,
    accuracy,
    mastery: scoreFor(accuracy, typed),
  };
};

// the whole progression step: fold a finished lesson's touches into the scores, then unlock
// whatever that finished. pure, so the server can persist the result and the browser can show
// it without either having to ask the other what the rules are
export const applyLesson = (
  progress: LearnProgress,
  tallies: LetterTally[],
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

  const next = { level: progress.level, letters };

  return { ...next, level: levelAfter(next) };
};
