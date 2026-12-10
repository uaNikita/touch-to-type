import _ from 'lodash';

import type { RunMetrics } from './metrics';

// the kinds of lesson the learn mode deals. a kind is chosen per lesson, at random, in proportion
// to its `share` among the kinds the level allows — so words come round about twice as often as
// combinations, in no fixed order. adding a kind is an entry here and a generator in
// utils/generateLearnLesson.ts, whose table is typed over these names: one without the other
// does not compile.
//
// why words keep the larger share: practice carries over best to what was practised, and what a
// visitor is here for is typing words. combinations drill the joins between letters, which a word
// list only meets in passing and which is where a fast typist's speed actually lives

export interface LessonKindSpec {
  // what the lesson is called where the visitor can see it
  name: string;
  // how often it is dealt, against the shares of the other kinds the level allows
  share: number;
  // the first level it is dealt at
  minLevel: number;
  // whether a finished one joins the history the arrow is read from and is written as a session.
  // one that is not still scores its letters: what it leaves out is the speed, which a drill
  // flatters — `ed ed ed` comes quicker than words do, and the arrow and /statistic would read
  // a lucky run of drills as progress
  recorded: boolean;
  // what is said as the lesson opens, or null for nothing
  note: string | null;
}

export const LESSON_KINDS = {
  words: {
    name: 'Words',
    share: 2,
    minLevel: 1,
    recorded: true,
    note: null,
  },
  // from level one, like the manuals' first `fjf jfj`: four of level one's eleven joins are words
  // already (at, it, to, ate), but ti, te, io and ea are not, and turn up only inside one
  combinations: {
    name: 'Combinations',
    share: 1,
    minLevel: 1,
    recorded: false,
    // a toast is glanced at, so it says what the lesson is and nothing more
    note: 'Combinations lesson. The letter combinations you type most, '
      + 'and the ones that trip you up.',
  },
} as const satisfies Record<string, LessonKindSpec>;

export type LessonKind = keyof typeof LESSON_KINDS;

const KINDS = Object.keys(LESSON_KINDS) as LessonKind[];

// the lesson after a letter opens is always this kind, built around that letter: every manual
// brings in a new key on its own before it asks for it inside words
export const OPENING_KIND: LessonKind = 'combinations';

// the last finished lesson, when its kind keeps it out of the history. the tiles read it out in
// place of the history's last run, with no arrow beside it
export interface OffRecordRun {
  kind: LessonKind;
  run: RunMetrics;
}

// `random` is the test's way in; everything else takes a fresh draw
export const pickLessonKind = (level: number, random = Math.random()): LessonKind => {
  const open = KINDS.filter(kind => level >= LESSON_KINDS[kind].minLevel);

  let point = random * _.sumBy(open, kind => LESSON_KINDS[kind].share);

  for (const kind of open) {
    point -= LESSON_KINDS[kind].share;

    if (point < 0) {
      return kind;
    }
  }

  return open[open.length - 1];
};

// what is said as a lesson opens, or null for nothing. the first lesson after a letter opens says
// nothing: the card for the new letter is up at that moment, and a toast under it would be one
// announcement too many
export const lessonNote = (kind: LessonKind, opened: string[] = []): string | null => (
  opened.length ? null : LESSON_KINDS[kind].note
);
