import { useTranslation } from 'react-i18next';

import styles from './bands.module.scss';

// a figure's rough scale as a track rather than a sentence, so it can be taken in at a glance.
// the cut-offs are typists' common rules of thumb rather than anything the app grades by —
// nothing on a typing screen colours a figure by them. the values arrive formatted, since a
// thousand is written differently in each language
interface BandsProps {
  low: string;
  high: string;
  unit?: string;
}

const Bands = ({ low, high, unit = '' }: BandsProps) => {
  const { t } = useTranslation();

  return (
    <figure className={styles.bands}>
      {/* the marks are for the eye; a screen reader gets each step's range inside the step */}
      <div className={styles.ticks} aria-hidden="true">
        <span className={styles.tick}>{low}{unit}</span>
        <span className={styles.tick}>{high}{unit}</span>
      </div>
      <ol className={styles.track}>
        <li className={`${styles.segment} ${styles.work}`}>
          {t('help.bands.work')}
          <span className={styles.range}>{t('help.bands.under', { value: `${low}${unit}` })}</span>
        </li>
        <li className={`${styles.segment} ${styles.good}`}>
          {t('help.bands.good')}
          <span className={styles.range}>{t('help.bands.between', { low, high: `${high}${unit}` })}</span>
        </li>
        <li className={`${styles.segment} ${styles.excellent}`}>
          {t('help.bands.excellent')}
          <span className={styles.range}>{t('help.bands.above', { value: `${high}${unit}` })}</span>
        </li>
      </ol>
    </figure>
  );
};

export default Bands;
