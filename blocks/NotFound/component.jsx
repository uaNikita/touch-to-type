import React from 'react';
import { Link } from 'react-router-dom';

import styles from './not-found.module.styl';

const Block = () => (
  <section className={styles.root}>
    <h2 className={styles.status}>
      404
    </h2>

    <div className={styles.text}>
      <h1 className={styles.title}>
        Oops! Page not found
      </h1>
      <p>
        Incorrectly typed address, or such a page on the site no longer exists.
      </p>
      <p>
        Go back to
        {' '}
        <Link to="/">
          home
        </Link>
        .
      </p>
    </div>
  </section>
);

export default Block;
