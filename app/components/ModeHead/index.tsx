import classNames from 'classnames';
import { useTranslation } from 'react-i18next';

import type { ReactNode } from 'react';

import Link from '../Link';
import styles from './mode-head.module.scss';

interface ModeHeadProps {
  // which mode: its name is the header's word for it, and its id on /help
  mode: 'learn' | 'practice' | 'race';
  // what the mode is, in half a line. give one only if it is still true after the first
  // session — anything about starting out is a lie by the third level, and the mode's own
  // screen says it better by then. without one the name takes the link on its line instead
  children?: ReactNode;
  // the one thing a mode may put beside its name, on the right of the same row. Race puts its
  // state there: a race has a state the lanes below it cannot say — what is being waited for —
  // and it belongs level with the name rather than down among the thing it is about. Learn
  // puts a piece of advice there, out of the flow so the row never grows with it
  aside?: ReactNode;
}

// the name of the mode at the top of its column. the typing screens were the only ones in the
// app without a heading — where you were was said by the gold underline in the header alone,
// and Learn is reached without choosing it at all, since it is the home page.
//
// no control and no state: an explanation somebody needs once does not earn a permanent
// chevron on a screen whose whole point is emptiness, so the long version stays on /help and
// every mode carries a link to it.
//
// the link goes to the mode's own section rather than to the list of them. /help names its
// sections after the modes, so the id is the mode itself — it was the name lowercased until the
// name became a word in the visitor's language. a section renamed on /help alone lands the
// visitor at the top of the page, which is the failure worth having
const ModeHead = ({ mode, children, aside }: ModeHeadProps) => {
  const { t } = useTranslation();
  const help = `/help#${mode}`;

  return (
    <div className={styles.intro}>
      <div className={classNames(styles.what, { [styles.head]: !children })}>
        {/* an <h1> rather than the span it was: this is the one heading a typing screen has,
            and without it the three modes were pages with no heading at all — which is what
            somebody arriving by keyboard or screen reader has to find the page by. it is drawn
            exactly as it was, weight included */}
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
