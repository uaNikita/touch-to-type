import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';

import Link from 'components/Link';
import styles from './mode-map.module.scss';

// the three modes as a shape rather than a sentence: what each one is, that the first two build
// on each other in that order, and that the last two are handed the same passages — which is
// the one thing about them a visitor cannot see from either mode's own screen.
//
// the taglines are the mode headings' own — both read `help.modes` — and the names link down to
// them, so the diagram doubles as this section's contents.
//
// it is markup rather than a picture on purpose: real text follows the type scale, both themes
// and every language for free, and there is no asset to keep in step with the modes it describes
const MODES = ['learn', 'practice', 'race'] as const;

const ModeMap = () => {
  const { t } = useTranslation();

  return (
    <figure className={styles.map}>
      {MODES.map((id, index) => (
        <Fragment key={id}>
          {/* between Learn and Practice alone — see the stylesheet for why the other pair is
              tied by the bracket instead */}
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
