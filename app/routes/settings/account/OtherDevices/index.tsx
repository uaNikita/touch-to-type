import { useState } from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';

import { useAppActions, useFetchActions, useMainActions } from 'store/react';
import Button from 'components/Button';

import styles from '../account.module.scss';

// signs the account out in every browser but this one: better-auth deletes the other `session`
// rows, and the next thing each of those browsers asks for is refused
const OtherDevices = () => {
  const { t } = useTranslation();
  const { fetchJSON } = useFetchActions();
  const { setGlobalMessage } = useMainActions();
  const { getData } = useAppActions();
  const [busy, setBusy] = useState(false);

  const signOut = () => {
    setBusy(true);

    fetchJSON('/api/auth/revoke-other-sessions', { body: {} })
      .then(({ ok, status }) => {
        // this browser was the one signed out, from another. `fetchJSON` lets a 401 of
        // better-auth's own pass, so a request of ours is what clears up after the session
        if (status === 401) {
          return getData();
        }

        setGlobalMessage(t(ok ? 'messages.signedOutElsewhere' : 'refusals.generic'));
      })
      // a request that never arrived has been said on screen already — see `fetchJSON`
      .catch(() => {})
      .finally(() => setBusy(false));
  };

  return (
    <section className={classNames(styles.section, styles.text)}>
      <h3 className={styles.title}>{t('settings.devices.title')}</h3>

      <p>{t('settings.devices.text')}</p>

      <Button onClick={signOut} isLoader={busy}>
        {t('settings.devices.submit')}
      </Button>
    </section>
  );
};

export default OtherDevices;
