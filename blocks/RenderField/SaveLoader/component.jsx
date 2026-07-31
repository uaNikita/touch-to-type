import React from 'react';

import styles from './save-loader.module.styl';

const Block = ({ show }) => (
  show ? <span className={`field__wrapper_async ${styles.root}`} /> : null
);

export default Block;
