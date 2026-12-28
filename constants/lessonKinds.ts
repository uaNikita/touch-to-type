import * as _ from 'lodash-es';

import { CAPITALS } from './learn';
import type { RunMetrics } from './metrics';

// the kinds of lesson the learn mode deals. a kind is drawn at random by its `share`,
// among the kinds the open letters allow. adding one is an entry here and a generator
// in utils/generateLearnLesson.ts, whose table is typed over these names: one without
// the other does not compile.
//
// words keep the larger share because practice carries over best to what was practised, and what a
// visitor is here for is typing words. combinations drill the joins between letters, which is where
// a fast typist's speed actually lives

export interface LessonKindSpec {
  // against the shares of the other kinds that can be dealt. 0 is never drawn
  share: number;
  // the letters and marks it cannot be written without, so it waits for the level that has them all
  needs: string[];
  // whether a finished one joins the history the arrow is read from and is written as a session.
  // one that is not still scores its letters. a drill flatters the speed: `ed ed ed` comes quicker
  // than words do, and a lucky run of drills would read as progress
  recorded: boolean;
  // whether the page says something as the lesson opens: `lessonNotes.<kind>` in constants/i18n
  announced: boolean;
}

export const LESSON_KINDS = {
  words: {
    share: 2,
    needs: [],
    recorded: true,
    announced: false,
  },
  // from level one, like the manuals' first `fjf jfj`: of level one's eleven joins only four are
  // words already, and the rest turn up only inside one
  combinations: {
    share: 1,
    needs: [],
    recorded: false,
    announced: true,
  },
  // connected sentences, a few short passages to a lesson: what the course is for. words stay as
  // often, because they drill a new mark harder
  prose: {
    share: 2,
    needs: [CAPITALS, '.'],
    recorded: true,
    announced: false,
  },
  // one whole text over a blank board, which finishes the course. never drawn: it is dealt when
  // `isExamDue` (constants/learn.ts) says so
  exam: {
    share: 0,
    needs: [],
    recorded: true,
    announced: true,
  },
} as const satisfies Record<string, LessonKindSpec>;

export type LessonKind = keyof typeof LESSON_KINDS;

// exactly the kinds with a message to say
export type AnnouncedKind = {
  [K in LessonKind]: (typeof LESSON_KINDS)[K]['announced'] extends true ? K : never
}[LessonKind];

const DRAWN = (Object.keys(LESSON_KINDS) as LessonKind[])
  .filter(kind => LESSON_KINDS[kind].share > 0);

// every manual brings in a new key on its own before it asks for it inside words
export const OPENING_KIND: LessonKind = 'combinations';

// the last finished lesson, when its kind keeps it out of the history. the tiles read it
// out with no arrow beside it
export interface OffRecordRun {
  kind: LessonKind;
  run: RunMetrics;
}

// `letters` is what the level has opened. `random` is the test's way in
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

// the first lesson after a letter opens says nothing: the card for the new letter is up at that
// moment, and a toast under it would be one announcement too many
export const lessonNote = (kind: LessonKind, opened: string[] = []): AnnouncedKind | null => (
  opened.length || !LESSON_KINDS[kind].announced ? null : kind as AnnouncedKind
);
