import type { ReactNode } from 'react';

import Metronome from './Metronome';

import styles from './actions.module.scss';

interface ActionsProps {
  // what the left of the bar reads out: each mode's own, since what a run is worth is the
  // mode's business. Race has no bar at all — its readout is the lanes, and it mounts the
  // metronome by itself
  statistic: ReactNode;
}

// the bar over the typing surface: the readout, and a metronome that renders nothing and only
// keeps the beat. its controls are settings, so they are rows in the panel the gear beside the
// line opens
const Actions = ({ statistic }: ActionsProps) => (
  <div className={styles.root}>
    {statistic}

    <Metronome />
  </div>
);

export default Actions;
