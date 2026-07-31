import React from 'react';
import classNames from 'classnames';

import styles from './loader.module.styl';

const Loader = ({ className, size }) => {
  let style;

  if (size) {
    const s = parseInt(size, 10);

    style = {
      width: s,
      height: s,
      borderWidth: s / 10,
    };
  }

  return (
    <span className={classNames(className, styles.root)}>
      <span className={styles.loader} style={style} />
    </span>
  );
};

export default Loader;
