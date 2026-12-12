import { Trans, useTranslation } from 'react-i18next';

import Link from '../Link';
import styles from './not-found.module.scss';

// the page itself, drawn by two things: the /404 and catch-all routes, and `boundary.tsx`
// beside it, which is what a route throws a 404 into. the status and the metadata belong to
// whichever of those is rendering it, so neither is here
const NotFound = () => {
  const { t } = useTranslation();

  return (
    <section className={styles.root}>
      <h2 className={styles.status}>
        404
      </h2>

      <div className={styles.text}>
        <h1 className={styles.title}>
          {t('notFound.title')}
        </h1>
        <p>
          {t('notFound.text')}
        </p>
        <p>
          <Trans i18nKey="notFound.back" components={{ home: <Link to="/" /> }} />
        </p>
      </div>
    </section>
  );
};

export default NotFound;
