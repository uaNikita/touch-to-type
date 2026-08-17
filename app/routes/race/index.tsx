import ModeHead from 'components/ModeHead';

import useQuickStart from './useQuickStart';

import styles from './race-start.module.scss';

// the mode's own page, and the whole of what entering a race is: the server matches you into a
// room that is waiting or opens a new one. it was `/race/quick-start` behind a redirect, from
// when the section's own url belonged to a menu — there is nothing to choose between here, so
// the url a visitor guesses is the one that starts a race
const Block = () => {
  const { start, error } = useQuickStart();

  return (
    <>
      {/* the tagline is tied to the state, and this is the state it belongs to: what a race is
          has to be said before the start, and once the text is moving the screen says it */}
      <ModeHead name="Race">The faster you type, the faster your animal runs</ModeHead>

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

      {error && <p className={styles.error}>{error}.</p>}
    </>
  );
};

export default Block;
