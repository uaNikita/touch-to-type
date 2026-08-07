import type { ReactNode } from 'react';

import styles from './setting.module.scss';

interface SettingProps {
  title: string;
  // what the choice actually does, in the visitor's terms rather than the code's. the design
  // carries one under every row and they are worth keeping: half of these settings are about
  // how hard the drill should be, which the title alone never says
  hint: string;
  children: ReactNode;
}

// one row of an options page: what is being set, the control that sets it, and a line saying
// what it is for. the design calls this `.tt-block-row` and puts it in a two-column grid,
// which is the stylesheet's business rather than this component's
const Setting = ({ title, hint, children }: SettingProps) => (
  <div className={styles.root}>
    <span className={styles.title}>{title}</span>

    {children}

    <span className={styles.hint}>{hint}</span>
  </div>
);

export default Setting;
