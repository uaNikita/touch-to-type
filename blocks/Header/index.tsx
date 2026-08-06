import Logo from 'blocks/Logo';
import NavLink from 'blocks/NavLink';
import UserMenu from './UserMenu';
import ThemeToggle from './ThemeToggle';
import { options, sections } from '../sections';

import styles from './header.module.scss';

// which section you are in is NavLink's own business: it renders a span rather than an anchor
// for the current one, and the gold underline is what marks it. there was a second highlight
// here, on the home page only, marking the mode the visitor was last in — it was the only
// thing that ever read a stored `user.mode`, and it went when the column did
const Block = () => {
  const items = sections.map(({ to, label, Icon }) => (
    <NavLink
      key={to}
      className={styles.item}
      activeClassName={styles.item_selected}
      to={to}
    >
      <Icon />

      <span>{label}</span>
    </NavLink>
  ));

  return (
    <header className={styles.root}>
      <Logo />

      <nav className={styles.sections}>
        {items}
      </nav>

      <span className={styles.spacer} />

      <ThemeToggle />

      {/* the gear is the same square as the toggle beside it, and carries no label in the
          row — its name is there for a screen reader alone */}
      <NavLink className={styles.gear} activeClassName={styles.gear_selected} to={options.to}>
        <options.Icon />

        <span className={styles.assistive}>{options.label}</span>
      </NavLink>

      <UserMenu />
    </header>
  );
};

export default Block;
