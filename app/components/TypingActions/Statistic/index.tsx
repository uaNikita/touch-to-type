import _ from 'lodash';

import { useSelector } from 'store/react';
import { wpmOf } from 'constants/metrics';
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
    const seconds = (Date.now() - startTypingTime) / 1000;

    // the hits alone, the way `metricsOf` and /statistic's chart both count: a typo is not
    // typing, and counting one as speed is what `883ff37` took out of the other two readings.
    // the clock here is the first keystroke rather than the gun, so it is `wpmOf`'s sum
    speed = `${Math.round(wpmOf(hits, seconds))} `;
  }

  return (
    <div className={styles.typingInfo}>
      <p title="Hits">
        <ThumbsUp className={styles.hits} />
        {hits}
      </p>

      <p title="Words per minute">
        <Gauge className={styles.speed} />
        {speed}
        {' '}
        wpm
      </p>

      <p title="Typos">
        <ThumbsDown className={styles.errors} />
        {typos}
      </p>
    </div>
  );
};

export default Statistic;
