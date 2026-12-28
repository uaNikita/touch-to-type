import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useEffect, useMemo, useRef } from 'react';
import { useFetcher } from 'react-router';
import * as _ from 'lodash-es';

import { pageMeta } from 'constants/meta';
import { keyboards } from 'constants/languages';
import { quoteAt } from 'constants/tips';
import { usePracticeActions, useSelector } from 'store/react';
import { tipFor } from 'store/slices/modes/learn';
import Loader from 'components/Loader';
import Actions from 'components/TypingActions';
import Keypad from 'components/Keypad';
import { useLocale } from 'components/useLocale';
import ModeHead from 'components/ModeHead';
import TypingText from 'components/TypingText';
import Metrics from './Metrics';

import type { PracticeText } from '../../../server/queries/texts.mts';
import type { Route } from './+types/index';

import styles from './practice.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, 'practice');

// every text comes from a resource route, the first included, so the one thing that can fail
// here is that request. without a boundary of its own it would fail as far up as the root and
// take the header with it. reloading is the whole of the recovery: there is nothing in the run
// in progress worth keeping
export const ErrorBoundary = () => {
  const { t } = useTranslation();

  return (
    <>
      <ModeHead mode="practice">{t('mode.practice')}</ModeHead>

      <p className={styles.failed}>{t('practice.failed')}</p>
    </>
  );
};

const Practice = () => {
  const { t } = useTranslation();
  const locale = useLocale();

  const {
    id, typed, rest, keyboard, tip,
  } = useSelector(({ practice, user, learn }) => ({
    id: practice.id,
    typed: practice.typed,
    rest: practice.rest,
    keyboard: user.keyboard,
    // practice keeps no count of its own: the learn mode's stands in, moved along by the
    // passages finished this sitting so the veil does not say the same thing all evening
    tip: tipFor(learn) + practice.passages,
  }));

  const {
    typeCharacter, updateCharToType, startPassage, startPassageOver,
  } = usePracticeActions();

  const fetcher = useFetcher<PracticeText | null>();

  // the keyboard's language rather than its name: russian's layouts all type the same russian
  const language = useMemo(
    () => _.find(keyboards, { name: keyboard })?.language,
    [keyboard],
  );

  // which run the next text has already been asked for, so the effect below asks once per
  // finished run rather than on every render it happens to find idle. the layout is half of the
  // answer: changing it clears the run, and before the first one is finished `id` is null on
  // both sides of the change
  const asked = useRef<string | null>(null);

  // nothing is being typed: either the page has just opened, or a run has just ended. the request
  // carries the finished id so the server can exclude it: that run's save is in flight at this very
  // moment, so the query cannot work it out for itself
  useEffect(() => {
    const run = `${keyboard}:${id}`;

    if (rest || !language || asked.current === run) {
      return;
    }

    asked.current = run;

    const params = new URLSearchParams({ language });

    if (id !== null) {
      params.set('exclude', String(id));
    }

    fetcher.load(`/practice/next?${params}`);
  }, [rest, id, keyboard, language, fetcher]);

  // the answer the run in progress was started from. fetcher.data stays as it is until the next
  // request answers, and it is compared by the answer rather than by id: a layout change clears the
  // run, so by the id alone the old passage would be started again on the new board
  const started = useRef<PracticeText | null>(null);

  useEffect(() => {
    if (fetcher.data && fetcher.data !== started.current) {
      started.current = fetcher.data;

      startPassage(fetcher.data);
    }
  }, [fetcher.data, startPassage]);

  // the keypad has to light the character the text is waiting for — before the first keystroke,
  // and after every one that lands
  useEffect(() => {
    updateCharToType();
  }, [typed, rest, updateCharToType]);

  // leaving the page gives a half-typed passage up, and coming back is starting it over
  useEffect(() => startPassageOver, [startPassageOver]);

  // nothing to type yet: either the catalogue is still answering, or it has answered and had
  // nothing for this layout — which is not a failure and not a wait
  const waiting: ReactNode = (fetcher.state === 'idle' && fetcher.data === null)
    ? t('practice.empty')
    : <Loader />;

  return (
    <>
      <ModeHead mode="practice">{t('mode.practice')}</ModeHead>

      <Actions statistic={<Metrics />} />

      <TypingText
        typed={typed}
        rest={rest}
        onType={typeCharacter}
        veilNote={t('surface.quote', quoteAt(locale, tip))}
      >
        {waiting}
      </TypingText>

      <Keypad hideable />
    </>
  );
};

export default Practice;
