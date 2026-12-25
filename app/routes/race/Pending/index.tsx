import { useTranslation } from 'react-i18next';

import Loader from 'components/Loader';
import ModeHead from 'components/ModeHead';

import styles from './pending.module.scss';

// the mode before there is a race to draw — the socket opening, the server finding a room, the
// room's first broadcast. all three are one screen, so arriving at /race is one loader rather
// than three, and the mode's name stands over it throughout instead of blinking out between
// them. it is also all the server can render here, so it is what a search engine reads of /race
const Pending = () => {
  const { t } = useTranslation();

  return (
    <>
      <ModeHead mode="race">{t('race.tagline')}</ModeHead>

      <Loader className={styles.loader} />
    </>
  );
};

export default Pending;
