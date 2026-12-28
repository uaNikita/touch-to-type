import type { ReactNode } from 'react';

import styles from './setting.module.scss';

// what a page or a panel of settings is laid out in: a column to each `Group`, three abreast
// while there is room for three. it is the same wherever the group is opened from
const Grid = ({ children }: { children: ReactNode }) => (
  <div className={styles.grid}>
    {children}
  </div>
);

export default Grid;
