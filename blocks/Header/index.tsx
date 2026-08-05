import _ from 'lodash';

import Logo from 'blocks/Logo';
import NavLink from 'blocks/NavLink';
import UserMenu from './UserMenu';

import styles from './header.module.scss';

const modesNavigation = [
  'Syllable',
  'Practice',
  'Game',
  'Race',
];

const Block = () => {
  // which section you are in is NavLink's own business: it renders a span rather than an anchor
  // for the current one. there was a second highlight here, on the home page only, marking the
  // mode the visitor was last in — it was the only thing that ever read a stored `user.mode`,
  // and it went when the column did
  const modes = modesNavigation.map(item => (
    <NavLink
      key={item}
      className={styles.item}
      activeClassName={styles.item_selected}
      to={`/${_.kebabCase(item)}`}
    >
      {item}
    </NavLink>
  ));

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
