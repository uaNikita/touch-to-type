import React from 'react';
import { withRouter, Link } from 'react-router-dom';

import styles from './logo.module.styl';

const Block = ({ location: { pathname } }) => {
  const props = {
    className: `far fa-keyboard ${styles.logo}`,
  };

  return pathname === '/'
    ? <span {...props} />
    : <Link {...props} to="/" />;
};

export default withRouter(Block);
