import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import Button from 'components/Button';
import Modal from 'components/Modal';
import DeleteAccountModal from './DeleteAccountModal';

import styles from './delete-account.module.scss';

const DeleteAccount = ({ hasPassword }: { hasPassword: boolean }) => {
  const [modal, setModal] = useState(false);

  const { t } = useTranslation();

  return (
    <div>
      <h3 className={styles.title}>
        {t('settings.delete.title')}
      </h3>

      <Button onClick={() => setModal(true)}>
        {t('settings.delete.open')}
      </Button>

      {modal && (
        <Modal onClose={() => setModal(false)} label={t('settings.delete.title')}>
          <DeleteAccountModal hasPassword={hasPassword} />
        </Modal>
      )}
    </div>
  );
};

export default DeleteAccount;
