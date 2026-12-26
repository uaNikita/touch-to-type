import { useTranslation } from 'react-i18next';

import Button from 'components/Button';
import ModeHead from 'components/ModeHead';

import raceRefusal from '../refusal';

import styles from '../race.module.scss';

interface RefusedProps {
  refusal: string;
  onRetry: () => void;
}

// no race and a reason why: an empty catalogue, a database that is not answering, a connection
// the server would not take. the button is the only one in the mode before the flag — with the
// asking done on arrival, a refused visitor would otherwise be left on a page that has stopped
// and offers nothing
const Refused = ({ refusal, onRetry }: RefusedProps) => {
  const { t } = useTranslation();

  return (
    <>
      <ModeHead mode="race">{t('race.tagline')}</ModeHead>

      <div className={styles.refused}>
        <p className={styles.error}>{raceRefusal(t, refusal)}</p>

        <Button onClick={onRetry}>
          {t('race.tryAgain')}
        </Button>
      </div>
    </>
  );
};

export default Refused;
