import { useLocation } from 'react-router-dom';
import classNames from 'classnames';
import _ from 'lodash';

import { useSelector } from 'ReduxUtils/react';
import Logo from 'Blocks/Logo/component';
import NavLink from 'Blocks/NavLink';
import UserMenu from './UserMenu/component';

import styles from './header.module.scss';

const modesNavigation = [
  'Syllable',
  'Text',
  'Game',
  'Race',
];

const Block = () => {
  const mode = useSelector(({ user }) => user.mode);

  const { pathname } = useLocation();

  const modes = modesNavigation.map(item => {
    const props = {
      className: styles.item,
      activeClassName: styles.item_selected,
      to: `/${_.kebabCase(item)}`,
    };

    // only for home page
    if (pathname === '/' && mode === item) {
      props.className = classNames(props.className, styles.item_active);
    }

    return (
      <NavLink key={item} {...props}>
        {item}
      </NavLink>
    );
  });

  return (
    <div className={styles.root}>
      <nav className={styles.child}>
        <Logo />

        <span className={styles['modes-title']}>Modes</span>

        {modes}
      </nav>

      <div className={styles.child}>
        <NavLink className={styles.item} activeClassName={styles.item_selected} to="/options">Options</NavLink>
        <NavLink className={styles.item} activeClassName={styles.item_selected} to="/statistic">Statistic</NavLink>

        <UserMenu />
      </div>
    </div>
  );
};

export default Block;
