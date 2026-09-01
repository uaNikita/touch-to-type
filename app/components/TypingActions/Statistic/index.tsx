import _ from 'lodash';

import { useSelector } from 'store/react';
import { Gauge, ThumbsDown, ThumbsUp } from 'lucide-react';

import styles from './statistic.module.scss';

const Statistic = () => {
  const { hits, typos, startTypingTime } = useSelector(({ main: { sessionStatistic } }) => ({
    startTypingTime: sessionStatistic.start,

    // a press records only the side it landed on, so the other key is missing and
    // sumBy comes back NaN rather than zero
    hits: _.sumBy(sessionStatistic.presses, 'hits') || 0,
    typos: _.sumBy(sessionStatistic.presses, 'typos') || 0,
  }));

  let speed = '-';

  if (startTypingTime) {
    // a live reading: the component re-renders on every keystroke and the speed is
    // meant to follow the clock, so reading it during render is the point
    // eslint-disable-next-line react-hooks/purity
    const time = (Date.now() - startTypingTime) / (1000 * 60);

    // the hits alone, the way `metricsOf` and /statistic's chart both count: a typo is not
    // typing, and counting one as speed is what `883ff37` took out of the other two readings.
    // this is the same figure that chart plots — characters a minute rather than the words a
    // minute Learn and Practice report, which is the same number over five
    speed = `${Math.round(hits / time)} `;
  }

  return (
    <div className={styles.typingInfo}>
      <p title="Hits">
        <ThumbsUp className={styles.hits} />
        {hits}
      </p>

      <p title="Characters per minute">
        <Gauge className={styles.speed} />
        {speed}
        {' '}
        cpm
      </p>

      <p title="Typos">
        <ThumbsDown className={styles.errors} />
        {typos}
      </p>
    </div>
  );
};

export default Statistic;
