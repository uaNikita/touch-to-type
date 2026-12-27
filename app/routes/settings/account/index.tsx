import classNames from 'classnames';
import { useTranslation } from 'react-i18next';

import { pageMeta } from 'constants/meta';
import { localeRedirect } from 'utils/locale';

import { auth } from '../../../../server/auth.mts';
import { getSessionUserFromRequest } from '../../../../server/controllers/api/authenticate.mts';

import ChangePassword from './ChangePassword';
import DeleteAccount from './DeleteAccount';
import OtherDevices from './OtherDevices';
import Profile from './Profile';

import type { Route } from './+types/index';

import styles from './account.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, 'account');

// the one tab of the section that needs a session, so the guard is here rather than on the
// layout, which would close the keyboard and the line to a visitor without an account.
//
// what it answers with is whether there is a password to change at all. an account made through
// *Continue with Google* has a `google` row in `account` and no `credential` one, and the form
// below asks for an old password that has never existed — better-auth refuses, in its own
// wording, and the visitor is left guessing which password it meant
export const loader = async ({ request }: Route.LoaderArgs) => {
  if (!await getSessionUserFromRequest(request)) {
    throw localeRedirect(request, '/authorization/sign-in');
  }

  const accounts = await auth.api.listUserAccounts({ headers: request.headers });

  return { hasPassword: accounts.some(({ providerId }) => providerId === 'credential') };
};

const Account = ({ loaderData: { hasPassword } }: Route.ComponentProps) => {
  const { t } = useTranslation();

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
