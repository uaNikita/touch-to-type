import classNames from 'classnames';
import { useLocation } from 'react-router';

import Link from '../Link';
import { site } from 'constants/site';
import { barePath } from 'utils/locale';

import styles from './logo.module.scss';

// the design's mark, drawn rather than fetched: a gold keycap with the caret standing in it.
// inline because it is two shapes and both take their colour from the theme — the packaged
// svg ships as two files, one per theme, and a component needs neither.
//
// this was the fontawesome keyboard glyph. the wordmark beside it is what says the name now,
// so the mark no longer has to read as "typing" on its own
const Mark = () => (
  <svg
    className={styles.mark}
    viewBox="0 0 100 100"
    width="22"
    height="22"
    aria-hidden="true"
    focusable="false"
  >
    <rect x="18" y="18" width="64" height="64" rx="14" fill="none" stroke="var(--tt-accent)" strokeWidth="8" />
    <rect x="46" y="34" width="8" height="32" rx="4" fill="var(--tt-ink)" />
  </svg>
);

interface LogoProps {
  // the header's logo gives up its word in a narrow window, so the row it shares still fits
  shrinks?: boolean;
}

// the home page's own logo is not a link to the home page — it was a span there before and
// still is. what changed is that the wordmark makes it read as a title rather than as a
// dead icon
const Logo = ({ shrinks = false }: LogoProps) => {
  const { pathname } = useLocation();
  const className = classNames(styles.logo, { [styles.shrinks]: shrinks });

  const content = (
    <>
      <Mark />

      <span className={styles.word}>{site}</span>
    </>
  );

  return barePath(pathname) === '/'
    ? <span className={className}>{content}</span>
    : <Link className={className} to="/">{content}</Link>;
};

export default Logo;
