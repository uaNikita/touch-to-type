import { useNavigate } from 'react-router';
import _ from 'lodash';

import { useActions, useSelector } from 'store/react';
import { keyboards } from 'constants/languages';

import styles from './quick-start.module.scss';

const base = '/race';

const Block = () => {
  const { keyboard, socket } = useSelector(({ user, race }) => ({
    keyboard: user.keyboard,
    socket: race.socket,
  }));

  const { setRace } = useActions();

  const navigate = useNavigate();

  const start = () => {
    const { language } = _.find(keyboards, { name: keyboard })!;

    socket!.emit('quick start', language, (data: string) => {
      if (data === 'Already have active race') {
        return;
      }

      setRace(data);

      // the id is a segment of its own now — it used to share one with a `race-` prefix,
      // which a route param is not allowed to do
      navigate(`${base}/${data}`);
    });
  };

  return (
    <>
      <p className={styles.info}>Here you can start fast races with random partners or bots</p>

      <button
        type="button"
        className="button"
        onClick={start}
      >
        Start
      </button>
    </>
  );
};

export default Block;
