import React from 'react';
import { Link } from 'react-router-dom';

import Header from 'Blocks/Header/container';

import styles from './home.module.styl';

const Block = () => (
  <>
    <Header />

    <div className={styles.activities}>
      <Link className={styles.activity} to="/syllable">Syllable</Link>
      <Link className={styles.activity} to="/text">Text</Link>
      <Link className={styles.activity} to="/game">Game</Link>
      <Link className={styles.activity} to="/race">Race</Link>
    </div>
  </>
);

export default Block;
