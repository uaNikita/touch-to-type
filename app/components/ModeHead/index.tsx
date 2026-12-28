import classNames from 'classnames';
import { useTranslation } from 'react-i18next';

import type { ReactNode } from 'react';

import Link from '../Link';
import styles from './mode-head.module.scss';

interface ModeHeadProps {
  // which mode: its name is the header's word for it, and its id on /help
  mode: 'learn' | 'practice' | 'race';
  // what the mode is, in half a line. give one only if it is still true after the first
  // session: anything about starting out is a lie by the third level. without one the name
  // takes the link on its line
  children?: ReactNode;
  // the one thing a mode may put on the right of its name. Race puts its state there, which
  // the lanes below cannot say. Learn puts a piece of advice there, out of the flow so that
  // the row never grows with it
  aside?: ReactNode;
}

// the name of the mode at the top of its column.
//
// no control and no state: an explanation somebody needs once does not earn a permanent
// chevron on a screen whose whole point is emptiness, so the long version stays on /help and
// every mode carries a link to it.
//
// /help names its sections after the modes, so the link's id is the mode itself. a section renamed
// on /help alone lands the visitor at the top of the page, which is the failure worth having
const ModeHead = ({ mode, children, aside }: ModeHeadProps) => {
  const { t } = useTranslation();
  const help = `/help#${mode}`;

  return (
    <div className={styles.intro}>
      <div className={classNames(styles.what, { [styles.head]: !children })}>
        {/* an <h1>, since this is the one heading a typing screen has: it is what somebody arriving
            by keyboard or screen reader finds the page by */}
        <h1 className={styles.name}>{t(`nav.${mode}`)}</h1>

        {children
          ? (
            <span className={styles.sub}>
              {children} — <Link to={help}>{t('mode.how')}</Link>
            </span>
          )
          : <Link to={help}>{t('mode.how')}</Link>}
      </div>

      {aside}
    </div>
  );
};

export default ModeHead;
