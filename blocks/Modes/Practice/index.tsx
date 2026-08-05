import type { ReactNode } from 'react';
import { useEffect, useMemo, useRef } from 'react';
import { useFetcher } from 'react-router';
import _ from 'lodash';
import classNames from 'classnames';

import { copy, pageMeta } from 'constants/meta';
import { keyboards } from 'constants/languages';
import { useActions, useSelector } from 'store/react';
import Loader from 'blocks/Loader';
import PureString from 'blocks/PureString';
import useTypingLoop from '../useTypingLoop';
import Actions from '../Actions';
import Keypad from '../Keypad';

import type { PracticeText } from '../../../server/queries/texts.mts';
import type { Route } from './+types/index';

import styles from './practice.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.practice);

const Practice = () => {
  const {
    id, typed, rest, hiddenChars, keyboard,
  } = useSelector(({ practice, user }) => ({
    id: practice.id,
    typed: practice.typed,
    rest: practice.rest,
    hiddenChars: user.hiddenChars,
    keyboard: user.keyboard,
  }));

  const { typePracticeMode, updatePracticeCharToType, startPractice } = useActions();

  useTypingLoop(typePracticeMode);

  const fetcher = useFetcher<PracticeText | null>();

  // the keyboard's language rather than its name: russian's two layouts type the same russian
  const language = useMemo(
    () => _.find(keyboards, { name: keyboard })?.language,
    [keyboard],
  );

  // which run the next text has already been asked for, so the effect below fires once per
  // finished run rather than on every render it happens to find idle. 'none' rather than null
  // because null is a real value here — it is what `id` is before the first run
  const asked = useRef<number | null | 'none'>('none');

  // nothing is being typed: either the page has just opened, or a run has just ended. the
  // request carries the finished id so the server can exclude it without waiting for the
  // session to be saved — that save is in flight at this very moment, which is the whole reason
  // `exclude` is a parameter rather than something the query works out for itself
  useEffect(() => {
    if (rest || !language || asked.current === id) {
      return;
    }

    asked.current = id;

    const params = new URLSearchParams({ language });

    if (id !== null) {
      params.set('exclude', String(id));
    }

    fetcher.load(`/practice/next?${params}`);
  }, [rest, id, language, fetcher]);

  // the text has arrived, so the run begins. comparing ids is what stops this from restarting
  // the run it has just started: fetcher.data stays as it is until the next request answers
  useEffect(() => {
    if (fetcher.data && fetcher.data.id !== id) {
      startPractice(fetcher.data);
    }
  }, [fetcher.data, id, startPractice]);

  // the keypad has to light the character the text is waiting for — before the first keystroke,
  // and after every one that lands
  useEffect(() => {
    updatePracticeCharToType();
  }, [typed, rest, updatePracticeCharToType]);

  const className = classNames('hidden-characters', {
    'hidden-characters_show': hiddenChars,
  });

  let body: ReactNode = <Loader size="30" />;

  if (rest || typed) {
    body = (
      <>
        <PureString
          className={styles.typed}
          string={typed}
          hiddenChars
        />

        <span className="cursor" />

        <PureString
          string={rest}
          hiddenChars
        />
      </>
    );
  }
  else if (fetcher.state === 'idle' && fetcher.data === null) {
    // the catalogue answered, and it had nothing for this layout. not a failure and not a wait
    body = 'There is nothing in the catalogue for this keyboard yet.';
  }

  return (
    <>
      <Actions />

      <div className={classNames(className, styles.area)}>
        {body}
      </div>

      <Keypad />
    </>
  );
};

export default Practice;
