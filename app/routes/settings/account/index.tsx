import { useTranslation } from 'react-i18next';

import { auth } from '../../../../server/auth.mts';
import { getSessionUserFromRequest } from '../../../../server/controllers/api/authenticate.mts';

import ChangePassword from './ChangePassword';
import DeleteAccount from './DeleteAccount';

import type { Route } from './+types/index';

import styles from './account.module.scss';

// whether there is a password here to change at all. an account made through *Continue with
// Google* has a `google` row in `account` and no `credential` one, and the form below asks for
// an old password that has never existed — better-auth refuses, in its own wording, and the
// visitor is left guessing which password it meant.
//
// the session is asked for first rather than left to the layout's own loader: the two run in
// parallel, so a redirect thrown up there is not something this one can count on having
// happened yet
export const loader = async ({ request }: Route.LoaderArgs) => {
  if (!await getSessionUserFromRequest(request)) {
    return { hasPassword: false };
  }

  const accounts = await auth.api.listUserAccounts({ headers: request.headers });

  return { hasPassword: accounts.some(({ providerId }) => providerId === 'credential') };
};

const Account = ({ loaderData: { hasPassword } }: Route.ComponentProps) => {
  const { t } = useTranslation();

  return (
    <>
      {hasPassword ? <ChangePassword /> : (
        <section className={styles.google}>
          <h3 className={styles.title}>{t('settings.password.googleTitle')}</h3>

          <p>{t('settings.password.google')}</p>
        </section>
      )}

      <DeleteAccount hasPassword={hasPassword} />
    </>
  );
};

export default Account;
