import type { ReactNode } from 'react';

import styles from './setting.module.scss';

// the settings that answer one question — how the caret looks, what the keyboard gives away —
// one under another in a column of their own. standing together is what says so: a heading over
// them would repeat the first of their titles
const Group = ({ children }: { children: ReactNode }) => (
  <div className={styles.group}>
    {children}
  </div>
);

export default Group;
