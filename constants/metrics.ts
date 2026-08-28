// how one run of typing went — a learn lesson, a practice passage — and nothing about what it
// unlocked. it sat in learn.ts while the learn mode was the only thing reporting a run, and it
// is here now because practice reports one on the same terms: the arithmetic is about
// keystrokes and a clock, which is the same question whatever produced the characters.
//
// what a run *is worth* is still each mode's own business — the score below reads as a lesson's
// achievement because a lesson is a fixed hundred characters, and practice deliberately does
// not show it, since a longer passage would score higher for the same typing.

// what a run counted, spaces included: these are about the keystrokes, where the learn mode's
// mastery tally is about the letters
export interface Run {
  typed: number;
  mistakes: number;
  ms: number;
}

export interface RunMetrics {
  // words per minute, a word being five characters — the convention every typing test uses,
  // and why this is not the `cpm` the race reads out
  wpm: number;
  accuracy: number;
  score: number;
}

// accuracy is cubed, so 90% is worth ~73% of the score and 80% barely half. that is the whole
// editorial position of the number: in a tutor, typing fast and wrong is not an achievement.
// the `words` factor is what makes a longer run worth more than a short one
export const scoreOf = (words: number, wpm: number, accuracy: number): number => (
  Math.round(words * wpm * (accuracy / 100) ** 3)
);

export const metricsOf = ({ typed, mistakes, ms }: Run): RunMetrics => {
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
