import { Link, useLocation } from 'react-router-dom';

import styles from './logo.module.scss';

const Block = () => {
  const { pathname } = useLocation();

  const props = {
    className: `far fa-keyboard ${styles.logo}`,
  };

  return pathname === '/'
    ? <span {...props} />
    : <Link {...props} to="/" />;
};

export default Block;
