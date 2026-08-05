import { Link } from 'react-router';

import { copy, pageMeta } from 'constants/meta';

import type { Route } from './+types/index';

import styles from './home.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.home);

// the header used to be rendered here, because / was the one route outside the branch that
// carried it. it is a layout route now, and this is the index route under it
const Block = () => (
  <div className={styles.activities}>
    <Link className={styles.activity} to="/syllable">Syllable</Link>
    <Link className={styles.activity} to="/practice">Practice</Link>
    <Link className={styles.activity} to="/game">Game</Link>
    <Link className={styles.activity} to="/race">Race</Link>
  </div>
);

export default Block;
