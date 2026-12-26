import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';

import Avatar from 'components/Avatar';
import Link from 'components/Link';
import { useSelector } from 'store/react';
import { barePath } from 'utils/locale';

import styles from './personal-menu.module.scss';

// the sign-out page signs out on arrival only when it is handed this, so the menu is the one way
// a single click does it — a link from anywhere else gets a button to press first
const personal: { pathname: string; text: 'account' | 'signOut'; state?: object }[] = [
  {
    pathname: '/settings/account',
    text: 'account',
  },
  {
    pathname: '/authorization/sign-out',
    text: 'signOut',
    state: { signOut: true },
  },
];

const PersonalMenu = () => {
  const { email, name, avatar } = useSelector(({ user }) => ({
    email: user.email,
    name: user.name,
    avatar: user.avatar,
  }));

  const { t } = useTranslation();

  const [menuOpened, setMenuOpened] = useState(false);

  const { pathname: currentPathname } = useLocation();

  useEffect(() => {
    const closeIfNeeded = (e: MouseEvent) => {
      let el = e.target as Element | null;

      // a click inside the menu leaves it open, so look for it on the way up
      while (el) {
        if (el && el.matches(`.${styles.menu}`)) {
          break;
        }

        el = el.parentElement;
      }

      if (!el) {
        setMenuOpened(false);
      }
    };

    document.addEventListener('click', closeIfNeeded);

    return () => document.removeEventListener('click', closeIfNeeded);
  }, []);

  const handleUserMenu = () => setMenuOpened(opened => !opened);

  // both are nullable in the store, but UserMenu only mounts this once signed in
  const nickname = (name || email)!;

  const links = personal.map(({ pathname, text, state }) => {
    const re = new RegExp(`^${pathname}`);

    const linkProps = {
      className: styles.item,
    };

    return re.test(barePath(currentPathname))
      ? (
        <span key={pathname} {...linkProps}>
          {t(`header.${text}`)}
        </span>
      )
      : (
        <Link key={pathname} {...linkProps} to={pathname} state={state}>
          {t(`header.${text}`)}
        </Link>
      );
  });

  return (
    <div className={`drop-down ${styles.menu}`}>
      <button
        type="button"
        className={`drop-down__button ${styles.button}`}
        onClick={handleUserMenu}
        // the picture says nothing to a screen reader, and the letter only a letter
        aria-label={t('header.account')}
        aria-expanded={menuOpened}
      >
        <Avatar className={styles.avatar} avatar={avatar} nickname={nickname} />
      </button>

      {menuOpened && (
        <nav className="drop-down__dd">
          {links}
        </nav>
      )}
    </div>
  );
};

export default PersonalMenu;
