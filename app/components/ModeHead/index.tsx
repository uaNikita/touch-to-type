import { Link } from 'react-router';
import classNames from 'classnames';

import type { ReactNode } from 'react';

import styles from './mode-head.module.scss';

interface ModeHeadProps {
  name: string;
  // what the mode is, in half a line. give one only if it is still true after the first
  // session — anything about starting out is a lie by the third level, and the mode's own
  // screen says it better by then. without one the name takes the link on its line instead
  children?: ReactNode;
}

// the name of the mode at the top of its column. the typing screens were the only ones in the
// app without a heading — where you were was said by the gold underline in the header alone,
// and Learn is reached without choosing it at all, since it is the home page.
//
// no control and no state: an explanation somebody needs once does not earn a permanent
// chevron on a screen whose whole point is emptiness, so the long version stays on /help and
// every mode carries a link to it.
//
// the link goes to the mode's own section rather than to the list of them, and the id is built
// out of the name because that is what /help names its sections after — a mode renamed on one
// side only lands the visitor at the top of the page, which is the failure worth having
const ModeHead = ({ name, children }: ModeHeadProps) => {
  const help = `/help#${name.toLowerCase()}`;

  return (
    <div className={classNames(styles.intro, { [styles.head]: !children })}>
      <span className={styles.name}>{name}</span>

      {children
        ? (
          <span className={styles.sub}>
            {children} — <Link to={help}>how it works</Link>
          </span>
        )
        : <Link to={help}>how it works</Link>}
    </div>
  );
};

export default ModeHead;
