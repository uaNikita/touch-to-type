import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { EXAM_ACCURACY, EXAM_REACH_MS } from 'constants/learn';
import { pageMeta } from 'constants/meta';
import { useLearnActions, useMainActions, useSelector } from 'store/react';
import { tipFor } from 'store/slices/modes/learn';
import { adviceAt, quoteAt } from 'constants/tips';
import { languageOf } from 'constants/languages';
import Actions from 'components/TypingActions';
import Keypad from 'components/Keypad';
import ModeHead from 'components/ModeHead';
import { useLocale } from 'components/useLocale';
import TypingText from 'components/TypingText';
import Advice from './Advice';
import Exam from './Exam';
import Metrics from './Metrics';
import NewLetter from './NewLetter';
import Progress from './Progress';

import type { Route } from './+types/index';

export const meta = (args: Route.MetaArgs) => pageMeta(args, 'home');

// the learn mode, and the page `/` answers with: the first thing a visitor sees is the lesson
// they are on, rather than a grid of tiles asking them to choose one
const Learn = () => {
  const {
    language, level, letters, tip, kind, note, typed, rest, exam,
  } = useSelector(({ learn, user }) => ({
    language: languageOf(user.keyboard),
    level: learn.progress[languageOf(user.keyboard)].level,
    letters: learn.progress[languageOf(user.keyboard)].letters,
    tip: tipFor(learn),
    kind: learn.lesson.kind,
    note: learn.lesson.note,
    typed: learn.lesson.typed,
    rest: learn.lesson.rest,
    exam: learn.exam,
  }));

  const {
    typeCharacter, updateCharToType, startLessonOver,
  } = useLearnActions();

  const { setGlobalMessage } = useMainActions();
  const { t } = useTranslation();
  const locale = useLocale();

  // a lesson that is not words says so as it opens, in the toast that takes itself away — so a
  // line of `ed ed ed` is never a surprise. said here rather than when the lesson is built,
  // because every page's render builds one and only this page should speak for it — and not from
  // under the card that says how an exam went
  const fresh = typed === '' && !exam;

  // the first thing a combinations lesson asks for is what its toast draws
  const join = fresh && kind === 'combinations' ? rest.split(' ')[0] : undefined;

  useEffect(() => {
    if (fresh && note) {
      setGlobalMessage(
        t(`lessonNotes.${note}`, { accuracy: EXAM_ACCURACY, ms: EXAM_REACH_MS }),
        join,
      );
    }
  }, [fresh, note, join, setGlobalMessage, t]);

  // leaving the page gives a half-typed lesson up, and coming back is starting it over
  useEffect(() => startLessonOver, [startLessonOver]);

  // the keypad has to light the character the lesson is waiting for — before the first
  // keystroke, and after every one that lands
  useEffect(() => {
    updateCharToType();
  }, [typed, rest, updateCharToType]);

  return (
    <>
      {/* the tagline says what holds at every level — the weakest letters drive the lesson.
          anything about starting out ("five letters, then one at a time") stops being true at
          level three, and the row of caps below says that more precisely anyway. it is also
          the home page's one line of copy a search engine reads above the lesson */}
      <ModeHead mode="learn" aside={<Advice {...adviceAt(tip)} />}>
        {t('mode.learn')}
      </ModeHead>

      <Actions statistic={<Metrics />} />

      {/* the design's order, and it is the order the page is read in: how the last lesson
          went, which letters that leaves you working on, then the line those letters spell.
          the block used to sit under the keyboard, where the progress it reports was two
          screenfuls away from the lesson that had just moved it */}
      <Progress language={language} level={level} letters={letters} />

      <TypingText
        typed={typed}
        rest={rest}
        onType={typeCharacter}
        veilNote={t('surface.quote', quoteAt(locale, tip))}
      />

      <Keypad blank={kind === 'exam'} />

      <NewLetter />
      <Exam />
    </>
  );
};

export default Learn;
