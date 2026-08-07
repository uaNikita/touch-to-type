import type { ReactNode } from 'react';

import { useActions, useSelector } from 'store/react';
import { Eye, EyeOff } from 'lucide-react';
import Statistic from './Statistic';
import Metronome from './Metronome';

import styles from './actions.module.scss';

interface ActionsProps {
  // what the left of the bar reads out. the hits/speed/typos trio is the default because it is
  // what three of the four modes want; Learn passes its own, since a lesson's speed, accuracy
  // and score say what those counters were being read for and say it per lesson
  statistic?: ReactNode;
}

const Actions = ({ statistic }: ActionsProps) => {
  const hiddenChars = useSelector(({ user }) => user.hiddenChars);

  const { setHiddenChars } = useActions();

  return (
    <div className={styles.root}>
      {statistic ?? <Statistic />}

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.eye}
          onClick={() => setHiddenChars(!hiddenChars)}
          title="Hidden characters"
          aria-label="Hidden characters"
        >
          {hiddenChars ? <EyeOff /> : <Eye />}
        </button>

        <Metronome />
      </div>
    </div>
  );
};

export default Actions;
