import React, { PureComponent } from 'react';
import { Link } from 'react-router-dom';

import Email from '../Email/component';

import styles from './footer.module.styl';

class Block extends PureComponent {
  year = new Date().getFullYear()

  render() {
    return (
      <footer className={styles.footer}>
        © 2016–{this.year} Touch to type
        <br />
        <Email />
        <br />
        <Link to="/help">Help</Link>
      </footer>
    );
  }
}

export default Block;
