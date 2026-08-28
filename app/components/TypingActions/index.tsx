import type { ReactNode } from 'react';

import Statistic from './Statistic';
import Metronome from './Metronome';

import styles from './actions.module.scss';

interface ActionsProps {
  // what the left of the bar reads out. the live hits/speed/typos trio is the default, and Race
  // is what is left taking it — Learn and Practice each pass their own, because both measure a
  // finished run, and a run's accuracy is what those two counters were being read for
  statistic?: ReactNode;
}

// the bar over the typing surface. it used to carry two controls on the right — the eye that
// toggled the whitespace marks and the metronome's play button with a slider hidden behind a
// hover — and both are settings, so both are settings rows now, in the panel the gear beside
// the line opens. what is left is the readout, and a metronome that renders nothing and only
// keeps the beat
const Actions = ({ statistic }: ActionsProps) => (
  <div className={styles.root}>
    {statistic ?? <Statistic />}

    <Metronome />
  </div>
);

export default Actions;
