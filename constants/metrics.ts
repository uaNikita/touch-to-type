// how one run of typing went, a learn lesson or a practice passage, and nothing about what it
// unlocked: keystrokes and a clock are the same question whatever produced the characters.
//
// what a run *is worth* is each mode's own business. the score reads as a lesson's achievement
// because learn caps the words it counts at two lines (`lessonMetrics`), and practice does not show
// it, since a longer passage would score higher for the same typing.
//
// `accuracyOf` is the one piece the race reads as well: its speed is the field's clock and it has
// no score, but how much of what you typed was right has to be the same arithmetic

// what a run counted, spaces included, where the learn mode's mastery tally is about the letters
export interface Run {
  typed: number;
  mistakes: number;
  ms: number;
}

export interface RunMetrics {
  // what the three figures below were worked out from, so that the tiles can show the sum with the
  // visitor's own numbers in it
  typed: number;
  landed: number;
  words: number;
  seconds: number;
  // a word being five characters that landed, the convention every typing test uses
  wpm: number;
  accuracy: number;
  score: number;
}

// `words` and `wpm` are both already net of typos, so accuracy is in this product three times over:
// 90% accurate is worth ~73% of the score and 80% barely half. that is the editorial position of
// the number: in a tutor, typing fast and wrong is not an achievement
export const scoreOf = (words: number, wpm: number, accuracy: number): number => (
  Math.round(words * wpm * (accuracy / 100))
);

// the share of the keystrokes that landed, as a percentage. two figures rather than a gross total,
// because the modes see different halves: Learn and Practice count every key pressed, where a lane
// on a race track knows how much of the text it got through and is told the typos.
//
// a run with nothing in it is 100: nothing was got wrong. a caller with nothing to report
// decides that before asking
export const accuracyOf = (landed: number, mistakes: number): number => {
  const typed = landed + mistakes;

  return typed > 0 ? (landed / typed) * 100 : 100;
};

// the clock starts on the first keystroke, so n keys are n − 1 gaps, and counting the first
// would credit a key typed in no time at all, about 1% over a lesson. text-entry research has
// measured speed this way since MacKenzie. the race is the one exception: its clock is the gun,
// so its first key did take time
const timedKeys = (landed: number) => Math.max(0, landed - 1);

// five keystrokes, spaces included, whatever the language, so a locale that reads speed in
// characters a minute multiplies by exactly this
export const CHARS_PER_WORD = 5;

export const wpmOf = (landed: number, seconds: number) => (
  // a run with no elapsed time is one nobody typed
  seconds > 0 ? timedKeys(landed) / CHARS_PER_WORD / (seconds / 60) : 0
);

export const metricsOf = ({ typed, mistakes, ms }: Run): RunMetrics => {
  // a typo is not typing: the caret stays put, so a wrong key already costs the time it took, and
  // the accuracy beside the speed is where it is charged
  const landed = typed - mistakes;
  // every key counts here, the first included: this is an amount of work rather than a rate
  const words = landed / CHARS_PER_WORD;
  const seconds = ms / 1000;

  const wpm = wpmOf(landed, seconds);
  const accuracy = accuracyOf(landed, mistakes);

  return {
    typed,
    landed,
    words,
    seconds,
    wpm,
    accuracy,
    score: scoreOf(words, wpm, accuracy),
  };
};

// how many runs the arrow is read from. one run against the one before is mostly noise, so the
// latest runs are compared with as many before them: ten and ten once there are twenty, and nothing
// under three a side, where it would still be a coin toss
const TREND_RUNS = 10;
export const TREND_MIN_RUNS = 3;

// both sides of the widest trend and nothing more
export const HISTORY_RUNS = TREND_RUNS * 2;

// oldest first, and the oldest falls off past HISTORY_RUNS
export const withRun = (history: RunMetrics[], run: RunMetrics): RunMetrics[] => (
  [...history, run].slice(-HISTORY_RUNS)
);

export interface Trend {
  // how many runs each side was read from
  runs: number;
  wpm: number;
  accuracy: number;
  score: number;
}

// a stretch of runs read as one. speed and accuracy are pooled, every key over every second,
// or a short run would count as much as a long one. the score is each run's own and has
// nothing to pool, so it is averaged
const pooled = (runs: RunMetrics[]) => {
  const sum = (pick: (run: RunMetrics) => number) => (
    runs.reduce((total, run) => total + pick(run), 0)
  );

  const seconds = sum(run => run.seconds);
  const timed = sum(run => timedKeys(run.landed));
  const landed = sum(run => run.landed);

  return {
    wpm: seconds > 0 ? timed / CHARS_PER_WORD / (seconds / 60) : 0,
    accuracy: accuracyOf(landed, sum(run => run.typed) - landed),
    score: sum(run => run.score) / runs.length,
  };
};

// the history oldest first, as a mode keeps it
export const trendOf = (history: RunMetrics[]): Trend | null => {
  const runs = Math.min(TREND_RUNS, Math.floor(history.length / 2));

  if (runs < TREND_MIN_RUNS) {
    return null;
  }

  const latest = pooled(history.slice(-runs));
  const before = pooled(history.slice(-2 * runs, -runs));

  return {
    runs,
    wpm: latest.wpm - before.wpm,
    accuracy: latest.accuracy - before.accuracy,
    score: latest.score - before.score,
  };
};
