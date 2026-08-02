import { useEffect } from 'react';
import classNames from 'classnames';

import { useActions, useSelector } from 'ReduxUtils/react';
import PureString from 'Blocks/PureString';
import useTypingLoop from '../../useTypingLoop';
import Actions from '../../Actions/component';
import Keypad from '../../Keypad/component';

import styles from './syllable-area.module.scss';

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
