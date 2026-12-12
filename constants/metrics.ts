// how one run of typing went — a learn lesson, a practice passage — and nothing about what it
// unlocked. it sat in learn.ts while the learn mode was the only thing reporting a run, and it
// is here now because practice reports one on the same terms: the arithmetic is about
// keystrokes and a clock, which is the same question whatever produced the characters.
//
// what a run *is worth* is still each mode's own business — the score below reads as a lesson's
// achievement because learn caps the words it counts at two lines (`lessonMetrics`), and
// practice deliberately does not show it, since a longer passage would score higher for the
// same typing.
//
// `accuracyOf` is the one piece of this the race reads as well, and on its own: a race has no run
// to report — its speed is the field's clock and it has no score — but the flag says how much of
// what you typed was right, and that has to be the same sentence about the same arithmetic.

// what a run counted, spaces included: these are about the keystrokes, where the learn mode's
// mastery tally is about the letters
export interface Run {
  typed: number;
  mistakes: number;
  ms: number;
}

export interface RunMetrics {
  // what the three figures below were worked out from, kept beside them so the tiles can show
  // the sum with the visitor's own numbers in it rather than redo it
  typed: number;
  landed: number;
  words: number;
  seconds: number;
  // words per minute, a word being five characters that landed — the convention every typing
  // test uses, and why this is not the `cpm` the race reads out
  wpm: number;
  accuracy: number;
  score: number;
}

// `words` and `wpm` are both already net of typos, so accuracy is in this product three times
// over and the factor below is only the third of them. that is the `accuracy ** 3` this used
// to spell out against gross figures, to the character — 90% accurate is still worth ~73% of
// the score and 80% barely half, which is the whole editorial position of the number: in a
// tutor, typing fast and wrong is not an achievement. the `words` factor is what makes a
// longer run worth more than a short one
export const scoreOf = (words: number, wpm: number, accuracy: number): number => (
  Math.round(words * wpm * (accuracy / 100))
);

// what share of the keystrokes landed, as a percentage. it takes the two figures separately
// rather than a gross total and a count of mistakes, because the three modes see different
// halves of the same pair: Learn and Practice count every key that was pressed, where a lane on
// a race track knows how much of the text it got through and is told the typos alongside it.
// both come to one question — of everything typed, how much of it was right.
//
// a run with nothing in it at all is 100 rather than 0: nothing was got wrong. that is the right
// answer for a mode reporting a run, and the wrong thing to put in front of somebody who never
// typed a character, so a caller with nothing to report decides that before asking
export const accuracyOf = (landed: number, mistakes: number): number => {
  const typed = landed + mistakes;

  return typed > 0 ? (landed / typed) * 100 : 100;
};

// the clock starts on the first keystroke, so that one took no time of its own: what the clock
// measured is the gaps between keystrokes, and n keys have n − 1 of them. counting the first
// would credit a key typed in no time at all — about 1% over a lesson. this is how text-entry
// research has measured speed since MacKenzie, and the race is the one place it does not apply:
// its clock is the gun, so its first key did take time
const timedKeys = (landed: number) => Math.max(0, landed - 1);

// what a word is to a speed: five keystrokes, spaces included, whatever the language — which is
// also why a locale that reads speed in characters a minute multiplies by exactly this
export const CHARS_PER_WORD = 5;

export const wpmOf = (landed: number, seconds: number) => (
  // a run with no elapsed time is not infinitely fast: it is a run nobody typed
  seconds > 0 ? timedKeys(landed) / CHARS_PER_WORD / (seconds / 60) : 0
);

export const metricsOf = ({ typed, mistakes, ms }: Run): RunMetrics => {
  // a typo is not typing: the caret stays put and the character has to be pressed again, so
  // what a run got through is the keystrokes that landed. that is the numerator every other
  // tutor's headline speed uses, and it means a wrong key costs the time it took rather than
  // being charged twice — the accuracy beside the speed is where it is charged
  const landed = typed - mistakes;
  // what the run got down, for the score. every key counts here: this is an amount of work
  // rather than a rate, so the first key is as much of it as any other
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

// the arrow beside a figure, and how many runs it is read from. one run against the one before
// is mostly noise — speed moves by a tenth between lessons for no reason at all — so the arrow
// compares the latest runs with as many before them: ten and ten once there are twenty, fewer
// while there are not, and nothing under three a side, where it would still be a coin toss
export const TREND_RUNS = 10;
export const TREND_MIN_RUNS = 3;

// what a mode keeps of its past runs: both sides of the widest trend and nothing more
export const HISTORY_RUNS = TREND_RUNS * 2;

// a finished run joins the history, oldest first, and the oldest falls off past HISTORY_RUNS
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

// a stretch of runs read as one. speed and accuracy are pooled — every key and every second of
// the stretch — rather than averaged run by run, which would let a short run count as much as a
// long one. the score is each run's own and has nothing to pool, so it is averaged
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
