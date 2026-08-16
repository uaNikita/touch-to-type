import { useNavigate } from 'react-router';
import _ from 'lodash';

import { useActions, useSelector } from 'store/react';
import { keyboards } from 'constants/languages';
import ModeHead from 'components/ModeHead';

import styles from './race-start.module.scss';

const base = '/race';

// the mode's own page, and the whole of what entering a race is: the server matches you into a
// room that is waiting or opens a new one. it was `/race/quick-start` behind a redirect, from
// when the section's own url belonged to a menu — there is nothing to choose between here, so
// the url a visitor guesses is the one that starts a race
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
      {/* the tagline is tied to the state, and this is the state it belongs to: what a race is
          has to be said before the start, and once the text is moving the screen says it */}
      <ModeHead name="Race">The faster you type, the faster your car goes</ModeHead>

      {/* no bots: two racers are the minimum a race starts at and nothing fills the second
          seat, so the line said something the mode cannot do */}
      <p className={styles.info}>
        Press Start and you are put into a room that is waiting, or a new one is opened for you.
        A race needs one other person to begin.
      </p>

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
