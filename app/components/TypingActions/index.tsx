import type { ReactNode } from 'react';

import Metronome from './Metronome';

import styles from './actions.module.scss';

interface ActionsProps {
  // what the left of the bar reads out: each mode's own, since what a run is worth is the mode's
  // business. Race has no bar: its readout is the lanes, and it mounts the metronome by itself
  statistic: ReactNode;
}

// the bar over the typing surface: the readout, and the metronome, which renders nothing
const Actions = ({ statistic }: ActionsProps) => (
  <div className={styles.root}>
    {statistic}

    <Metronome />
  </div>
);

export default Actions;
