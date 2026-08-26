import { Fragment } from 'react';
import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';

import styles from './mode-map.module.scss';

// the three modes as a shape rather than a sentence: what each one is, that the first two build
// on each other in that order, and that the last two are handed the same passages — which is
// the one thing about them a visitor cannot see from either mode's own screen.
//
// the taglines are the mode headings' own, word for word, and the names link down to them, so
// the diagram doubles as this section's contents.
//
// it is markup rather than a picture on purpose: real text follows the type scale, both themes
// and any future translation for free, and there is no asset to keep in step with the modes it
// describes
const MODES = [
  { id: 'learn', name: 'Learn', what: 'the alphabet, a letter at a time' },
  { id: 'practice', name: 'Practice', what: 'real sentences, one after another' },
  { id: 'race', name: 'Race', what: 'the same text, against other people' },
];

const ModeMap = () => (
  <figure className={styles.map}>
    {MODES.map(({ id, name, what }, index) => (
      <Fragment key={id}>
        {/* between Learn and Practice alone — see the stylesheet for why the other pair is
            tied by the bracket instead */}
        {index === 1 && <ChevronRight className={styles.arrow} aria-hidden="true" />}

        <Link to={`#${id}`} className={styles.mode}>
          <span className={styles.name}>{name}</span>
          <span className={styles.what}>{what}</span>
        </Link>
      </Fragment>
    ))}

    <span className={styles.shared}>the same passages</span>
  </figure>
);

export default ModeMap;
