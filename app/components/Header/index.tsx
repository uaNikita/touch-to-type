import { useTranslation } from 'react-i18next';

import Logo from 'components/Logo';
import NavLink from 'components/NavLink';
import UserMenu from './UserMenu';
import ThemeSwitch from './ThemeSwitch';
import { sections, settings } from '../sections';

import styles from './header.module.scss';

// which section you are in is NavLink's own business: it renders a span rather than an anchor
// for the current one, and the gold underline is what marks it. there was a second highlight
// here, on the home page only, marking the mode the visitor was last in — it was the only
// thing that ever read a stored `user.mode`, and it went when the column did
const Header = () => {
  const { t } = useTranslation();

  const items = sections.map(({ to, name, Icon }) => (
    <NavLink
      key={to}
      className={styles.item}
      activeClassName={styles.selected}
      to={to}
    >
      <Icon />

      <span>{t(`nav.${name}`)}</span>
    </NavLink>
  ));

  return (
    <header className={styles.root}>
      <Logo shrinks />

      <nav className={styles.sections}>
        {items}
      </nav>

      <span className={styles.spacer} />

      {/* a wrapper so the stylesheet can take the switch out of a narrow row */}
      <div className={styles.theme}>
        <ThemeSwitch />
      </div>

      {/* the gear carries no label in the row — its name is there for a screen reader alone */}
      <NavLink
        className={`icon-button icon-button_boxed ${styles.gear}`}
        activeClassName={styles.selected}
        to={settings.to}
      >
        <settings.Icon />

        <span className={styles.assistive}>{t(`nav.${settings.name}`)}</span>
      </NavLink>

      <UserMenu />
    </header>
  );
};

export default Header;
