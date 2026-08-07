import { PureComponent } from 'react';
import { Link } from 'react-router';

import Email from '../Email';

import styles from './footer.module.scss';

// three things separated by dots, centred, with no rule above them. it had a hairline and a
// left-to-right row before this, and before that three centred lines led by the copyright —
// a footer that announced itself before it offered anything.
//
// the dots are spans rather than a `gap` with pseudo-elements because they are content: read
// aloud, "email · year · help" is the list it looks like
class Block extends PureComponent {
  year = new Date().getFullYear();

  render() {
    return (
      <footer className={styles.footer}>
        <Email className={styles.link} />

        <span>·</span>

        <span>© 2016–{this.year}</span>

        <span>·</span>

        <Link className={styles.link} to="/help">Help</Link>
      </footer>
    );
  }
}

export default Block;
