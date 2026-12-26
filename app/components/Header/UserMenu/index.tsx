import { useTranslation } from 'react-i18next';

import Link from 'components/Link';
import { useReturnState } from 'components/returnTo';
import { useSelector } from 'store/react';
import PersonalMenu from './PersonalMenu';

import styles from './user-menu.module.scss';

// signing in is a page rather than a drop-down here: the address is worth having, a password
// manager wants a real form to fill, and the links out of the form — restore access, sign up —
// have somewhere to go without the panel they were opened from vanishing under them
const UserMenu = () => {
  // the session is an httpOnly cookie now, so there is no token here to look for — being
  // signed in is having been hydrated with an account
  const id = useSelector(({ user }) => user.id);
  const returnState = useReturnState();
  const { t } = useTranslation();

  return id
    ? <PersonalMenu />
    : (
      <Link className={styles.signIn} to="/authorization/sign-in" state={returnState}>
        {t('header.signIn')}
      </Link>
    );
};

export default UserMenu;
