import classNames from 'classnames';

import { useActions, useSelector } from 'ReduxUtils/react';
import Statistic from './Statistic/component';
import Metronome from './Metronome/component';

import styles from './actions.module.scss';

const Actions = () => {
  const hiddenChars = useSelector(({ user }) => user.hiddenChars);

  const { setHiddenChars } = useActions();

  return (
    <div className={styles.root}>
      <Statistic />

      <div className={styles.actions}>
        <button
          type="button"
          className={classNames('fas', hiddenChars ? 'fa-eye-slash' : 'fa-eye', styles.eye)}
          onClick={() => setHiddenChars(!hiddenChars)}
          title="Hidden characters"
          aria-label="Hidden characters"
        />

        <Metronome />
      </div>
    </div>
  );
};

export default Actions;
