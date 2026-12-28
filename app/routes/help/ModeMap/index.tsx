import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';

import Link from 'components/Link';
import styles from './mode-map.module.scss';

// the three modes as a shape rather than a sentence: the first two build on each other in
// that order, and the last two are handed the same passages, which a visitor cannot see from
// either mode's own screen.
//
// the taglines are the mode headings' own, and the names link down to them, so the diagram doubles
// as this section's contents. markup rather than a picture: real text follows the type scale, both
// themes and every language for free
const MODES = ['learn', 'practice', 'race'] as const;

const ModeMap = () => {
  const { t } = useTranslation();

  return (
    <figure className={styles.map}>
      {MODES.map((id, index) => (
        <Fragment key={id}>
          {/* between Learn and Practice alone: the stylesheet says why the other pair is tied by
              the bracket instead */}
          {index === 1 && <ChevronRight className={styles.arrow} aria-hidden="true" />}

          <Link to={`#${id}`} className={styles.mode}>
            <span className={styles.name}>{t(`nav.${id}`)}</span>
            <span className={styles.what}>
              {t(`help.modes.${id}`).split(/(?<=,) /).map((phrase, at) => (
                <Fragment key={phrase}>
                  {at > 0 && ' '}
                  <span className={styles.phrase}>{phrase}</span>
                </Fragment>
              ))}
            </span>
          </Link>
        </Fragment>
      ))}

      <span className={styles.shared}>{t('help.modes.shared')}</span>
    </figure>
  );
};

export default ModeMap;
