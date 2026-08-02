import _ from 'lodash';

import { useSelector } from 'ReduxUtils/react';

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

    speed = Math.round((hits + typos) / time);

    speed += ' ';
  }

  return (
    <div className={styles['typing-info']}>
      <p title="Hits">
        <i className={`fas fa-thumbs-up ${styles.hits}`} />
        {hits}
      </p>

      <p title="Characters per minute">
        <i className={`fas fa-tachometer-alt ${styles.speed}`} />
        {speed}
        {' '}
        cpm
      </p>

      <p title="Typos">
        <i className={`fas fa-thumbs-down ${styles.errors}`} />
        {typos}
      </p>
    </div>
  );
};

export default Statistic;
