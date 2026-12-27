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

// the mode asks a resource route for every text it types, including the first, so the one thing
// that can fail here is that request — and without a boundary of its own it fails as far up as
// the root, which takes the header and the whole page with it. the mode is what broke, so the
// mode is what says so, and reloading is honestly the whole of the recovery: the run in the
// store is a run in progress and there is nothing of it worth keeping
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
    typeCharacter, updateCharToType, startPassage, startPassageOver, discountAway,
  } = usePracticeActions();

  const fetcher = useFetcher<PracticeText | null>();

  // the keyboard's language rather than its name: russian's two layouts type the same russian
  const language = useMemo(
    () => _.find(keyboards, { name: keyboard })?.language,
    [keyboard],
  );

  // which run the next text has already been asked for, so the effect below fires once per
  // finished run rather than on every render it happens to find idle. the layout is half of the
  // answer: changing it clears the run, and before the first one is finished `id` is null on
  // both sides of that — so by the id alone the new layout never got a text
  const asked = useRef<string | null>(null);

  // nothing is being typed: either the page has just opened, or a run has just ended. the
  // request carries the finished id so the server can exclude it without waiting for the
  // session to be saved — that save is in flight at this very moment, which is the whole reason
  // `exclude` is a parameter rather than something the query works out for itself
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
  // request answers, so this is compared by the answer rather than by id: after a layout change
  // clears the run, the old passage's id no longer matched, and it was started again on the new
  // board — for good, when the new language had nothing in the catalogue to replace it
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
        onAway={discountAway}
        veilNote={t('surface.quote', quoteAt(locale, tip))}
      >
        {waiting}
      </TypingText>

      <Keypad hideable />
    </>
  );
};

export default Practice;
