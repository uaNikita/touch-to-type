import { useTranslation } from 'react-i18next';

import Link from 'components/Link';
import { guideHref } from 'constants/guide';

import type { Advice as AdviceProps } from 'constants/tips';

import styles from './advice.module.scss';

// a different piece of advice every lesson, on the right of the mode's name — handed to
// ModeHead as its aside. drawn out of the flow, so however many lines one runs to, the line
// being typed stays where it is; the stylesheet says how.
//
// advice that a study backs ends on a link to the section of /guide that names it: the advice
// is the friend beside you, and the guide is where they got it from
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
