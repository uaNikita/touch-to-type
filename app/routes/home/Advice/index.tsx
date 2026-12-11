import type { ReactNode } from 'react';

import styles from './advice.module.scss';

// a different piece of advice every lesson, on the right of the mode's name — handed to
// ModeHead as its aside. drawn out of the flow, so however many lines one runs to, the line
// being typed stays where it is; the stylesheet says how
const Advice = ({ children }: { children: ReactNode }) => (
  <p className={styles.root}>{children}</p>
);

export default Advice;
