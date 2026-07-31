import React from 'react';
import { withRouter, Route } from 'react-router-dom';
import classNames from 'classnames';
import _ from 'lodash';

import Logo from 'Blocks/Logo/component';
import NavLink from 'Blocks/NavLink';
import UserMenu from './UserMenu/container';

import styles from './header.module.styl';

const modesNavigation = [
  'Syllable',
  'Text',
  'Game',
  'Race',
];

const Block = ({ location: { pathname }, mode }) => {
  const modes = modesNavigation.map(item => {
    const props = {
      key: item,
      className: styles.item,
      activeClassName: styles.item_selected,
      to: `/${_.kebabCase(item)}`,
    };

    // only for home page
    if (pathname === '/' && mode === item) {
      props.className = classNames(props.className, styles.item_active);
    }

    return (
      <NavLink {...props}>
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

        <Route path="/" component={UserMenu} />
      </div>
    </div>
  );
};

export default withRouter(Block);
