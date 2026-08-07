import type { ReactNode } from 'react';

import styles from './setting.module.scss';

// settings come in groups and a group is always laid out the same way, whether it is on an
// options page or open beside the line it changes. two columns, because a row is a short
// control and a line of prose under it — one column would be a very tall page and three would
// break the hint onto four lines
const Grid = ({ children }: { children: ReactNode }) => (
  <div className={styles.grid}>
    {children}
  </div>
);

export default Grid;
