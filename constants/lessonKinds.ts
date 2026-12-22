import * as _ from 'lodash-es';

import { CAPITALS } from './learn';
import type { RunMetrics } from './metrics';

// the kinds of lesson the learn mode deals. a kind is chosen per lesson, at random, in proportion
// to its `share` among the kinds the open letters allow — so words come round about twice as often
// as combinations, in no fixed order. adding a kind is an entry here and a generator in
// utils/generateLearnLesson.ts, whose table is typed over these names: one without the other
// does not compile.
//
// why words keep the larger share: practice carries over best to what was practised, and what a
// visitor is here for is typing words. combinations drill the joins between letters, which a word
// list only meets in passing and which is where a fast typist's speed actually lives

export interface LessonKindSpec {
  // how often it is dealt, against the shares of the other kinds that can be. 0 is never drawn
  share: number;
  // the letters and marks it cannot be written without, so it waits for the level that has them all
  needs: string[];
  // whether a finished one joins the history the arrow is read from and is written as a session.
  // one that is not still scores its letters: what it leaves out is the speed, which a drill
  // flatters — `ed ed ed` comes quicker than words do, and the arrow and /statistic would read
  // a lucky run of drills as progress
  recorded: boolean;
  // whether the page says something as the lesson opens. what it says is a message in
  // constants/i18n under `lessonNotes`, one for each kind that does
  announced: boolean;
}

export const LESSON_KINDS = {
  words: {
    share: 2,
    needs: [],
    recorded: true,
    announced: false,
  },
  // from level one, like the manuals' first `fjf jfj`: four of level one's eleven joins are words
  // already (at, it, to, ate), but ti, te, io and ea are not, and turn up only inside one
  combinations: {
    share: 1,
    needs: [],
    recorded: false,
    // a toast is glanced at, so it says what the lesson is and nothing more
    announced: true,
  },
  // connected sentences, a few short passages to a lesson: what the course is for, as soon as there
  // is enough open to write one. as often as words, which stay because they drill a new mark harder
  prose: {
    share: 2,
    needs: [CAPITALS, '.'],
    recorded: true,
    announced: false,
  },
  // one whole text over a blank board, and what finishes the course. never drawn: it is
  // dealt when `isExamDue` (constants/learn.ts) says so, which no level does by itself
  exam: {
    share: 0,
    needs: [],
    recorded: true,
    announced: true,
  },
} as const satisfies Record<string, LessonKindSpec>;

export type LessonKind = keyof typeof LESSON_KINDS;

// the kinds that say something as they open — exactly the ones with a message to say
export type AnnouncedKind = {
  [K in LessonKind]: (typeof LESSON_KINDS)[K]['announced'] extends true ? K : never
}[LessonKind];

const DRAWN = (Object.keys(LESSON_KINDS) as LessonKind[])
  .filter(kind => LESSON_KINDS[kind].share > 0);

// the lesson after a letter opens is always this kind, built around that letter: every manual
// brings in a new key on its own before it asks for it inside words
export const OPENING_KIND: LessonKind = 'combinations';

// the last finished lesson, when its kind keeps it out of the history. the tiles read it out in
// place of the history's last run, with no arrow beside it
export interface OffRecordRun {
  kind: LessonKind;
  run: RunMetrics;
}

// `letters` is what the level has opened. `random` is the test's way in; everything else takes a
// fresh draw
export const pickLessonKind = (letters: string[], random = Math.random()): LessonKind => {
  const open = DRAWN.filter(kind => LESSON_KINDS[kind].needs.every(unit => letters.includes(unit)));

  let point = random * _.sumBy(open, kind => LESSON_KINDS[kind].share);

  for (const kind of open) {
    point -= LESSON_KINDS[kind].share;

    if (point < 0) {
      return kind;
    }
  }

  return open[open.length - 1];
};

// the kind whose message is said as a lesson opens, or null for nothing. the first lesson after a
// letter opens says nothing: the card for the new letter is up at that moment, and a toast under
// it would be one announcement too many
export const lessonNote = (kind: LessonKind, opened: string[] = []): AnnouncedKind | null => (
  opened.length || !LESSON_KINDS[kind].announced ? null : kind as AnnouncedKind
);
