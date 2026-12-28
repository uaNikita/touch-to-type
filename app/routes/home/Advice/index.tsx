import { useTranslation } from 'react-i18next';

import Link from 'components/Link';
import { guideHref } from 'constants/guide';

import type { Advice as AdviceProps } from 'constants/tips';

import styles from './advice.module.scss';

// a different piece of advice every lesson, handed to ModeHead as its aside and drawn out of the
// flow, see the stylesheet.
//
// advice that a study backs ends on a link to the section of /guide that says so
const Advice = ({ id, why }: AdviceProps) => {
  const { t } = useTranslation();

  return (
    <p className={styles.root}>
      {t(`advice.items.${id}`)}
      {why && (
        <>
          {' '}
          <Link className={styles.why} to={guideHref(why)}>{t('advice.why')}</Link>
        </>
      )}
    </p>
  );
};

export default Advice;
