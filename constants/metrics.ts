// how one run of typing went — a learn lesson, a practice passage — and nothing about what it
// unlocked. it sat in learn.ts while the learn mode was the only thing reporting a run, and it
// is here now because practice reports one on the same terms: the arithmetic is about
// keystrokes and a clock, which is the same question whatever produced the characters.
//
// what a run *is worth* is still each mode's own business — the score below reads as a lesson's
// achievement because a lesson is a fixed hundred characters, and practice deliberately does
// not show it, since a longer passage would score higher for the same typing.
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

export const metricsOf = ({ typed, mistakes, ms }: Run): RunMetrics => {
  // a typo is not typing: the caret stays put and the character has to be pressed again, so
  // what a run got through is the keystrokes that landed. that is the numerator every other
  // tutor's headline speed uses, and it means a wrong key costs the time it took rather than
  // being charged twice — the accuracy beside the speed is where it is charged
  const landed = typed - mistakes;
  const words = landed / 5;
  const seconds = ms / 1000;

  // a run with no elapsed time is not infinitely fast: it is a run nobody typed
  const wpm = ms > 0 ? words / (seconds / 60) : 0;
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
