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

      {/* what the visitor is agreeing to, and the pacemakers are said here rather than
          discovered on the track — see BOT_FACTORS in constants/race.ts for why they are
          not an opponent */}
      <p className={styles.info}>
        Press Start and you are put into a room that is waiting, or a new one is opened for you.
        If nobody else turns up, pacemakers fill the empty lanes and run at about your speed —
        so a race never waits on somebody else being here.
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
