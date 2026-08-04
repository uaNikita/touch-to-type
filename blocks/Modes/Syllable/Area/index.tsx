import { useEffect } from 'react';
import classNames from 'classnames';

import { copy, pageMeta } from 'constants/meta';
import { useActions, useSelector } from 'store/react';
import PureString from 'blocks/PureString';
import useTypingLoop from '../../useTypingLoop';
import Actions from '../../Actions';
import Keypad from '../../Keypad';

import type { Route } from './+types/index';

import styles from './syllable-area.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.syllable);

const SyllableArea = () => {
  const { hiddenChars, lesson: { typed, rest } } = useSelector(({ user, syllable }) => ({
    hiddenChars: user.hiddenChars,
    lesson: syllable.lesson,
  }));

  const { typeSyllableMode, updateSyllableCharToType } = useActions();

  useTypingLoop(typeSyllableMode);

  // the keypad has to light the first character before anything is typed
  useEffect(() => {
    updateSyllableCharToType();
  }, [updateSyllableCharToType]);

  const className = classNames(
    'hidden-characters',
    {
      'hidden-characters_show': hiddenChars,
    },
  );

  return (
    <>
      <Actions />
      <div className={classNames(className, styles.area)}>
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
      </div>
      <Keypad />
    </>
  );
};

export default SyllableArea;
