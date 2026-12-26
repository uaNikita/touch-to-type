import classNames from 'classnames';
import { useTranslation } from 'react-i18next';

import SignInLinks from 'components/SignInLinks';
import { pageMeta } from 'constants/meta';

import { auth } from '../../../../server/auth.mts';
import { getSessionUserFromRequest } from '../../../../server/controllers/api/authenticate.mts';

import ChangePassword from './ChangePassword';
import DeleteAccount from './DeleteAccount';
import OtherDevices from './OtherDevices';
import Profile from './Profile';

import type { Route } from './+types/index';

import styles from './account.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, 'account');

// null is a visitor without an account, and the page is an invitation then rather than a redirect:
// the tab is in everybody's menu, and what an account would keep is worth saying where the
// settings are.
//
// with one, it is whether there is a password to change at all. an account made through *Continue
// with Google* has a `google` row in `account` and no `credential` one, and the form below asks
// for an old password that has never existed — better-auth refuses, in its own wording, and the
// visitor is left guessing which password it meant
export const loader = async ({ request }: Route.LoaderArgs) => {
  if (!await getSessionUserFromRequest(request)) {
    return null;
  }

  const accounts = await auth.api.listUserAccounts({ headers: request.headers });

  return { hasPassword: accounts.some(({ providerId }) => providerId === 'credential') };
};

const Guest = () => {
  const { t } = useTranslation();

  return (
    <section className={styles.guest}>
      <p>{t('settings.guest.now')}</p>
      <p>{t('settings.guest.account')}</p>
      <SignInLinks />
    </section>
  );
};

const Account = ({ loaderData }: Route.ComponentProps) => {
  const { t } = useTranslation();

  if (!loaderData) {
    return <Guest />;
  }

  const { hasPassword } = loaderData;

  return (
    <>
      <section className={styles.section}>
        <h3 className={styles.title}>{t('settings.profile.title')}</h3>

        <Profile />
      </section>

      {hasPassword ? <ChangePassword /> : (
        <section className={classNames(styles.section, styles.text)}>
          <h3 className={styles.title}>{t('settings.password.googleTitle')}</h3>

          <p>{t('settings.password.google')}</p>
        </section>
      )}

      <OtherDevices />

      <DeleteAccount hasPassword={hasPassword} />
    </>
  );
};

export default Account;
