import { Link } from 'react-router';

import { rank } from 'constants/race';
import { useSelector } from 'store/react';

import type { RaceUser } from '../types';

import styles from './results.module.scss';

interface ResultsProps {
  users: RaceUser[];
  you: string;
  // the one figure the server has no way of knowing: it only ever saw the characters that were
  // right, since a typo never leaves the browser as text. it arrives as a number rather than
  // being read out of the store here because the session statistic is zeroed the moment the
  // typing surface unmounts, which is exactly what putting this screen up does — so it is
  // snapshotted at the flag and null after a reload, when there is honestly nothing left to say
  accuracy: number | null;
  // why a rematch did nothing, if it did nothing. the button is up beside the mode's name and
  // this is under the thing it would have replaced
  error: string | null;
}

// what the lanes cannot say.
//
// the place, the speed and the errors are in the table above, so what is left is the one
// sentence worth adding to it — and the rule it is written to is that a race may not be a place
// to lose. nobody is labelled last, there is no "you were beaten by" anywhere, and the gap shown
// is the gap to the lane *directly ahead*: four seconds off the next lane is something to have
// another go at, where thirty off the front is only something to feel about. the winner gets the
// same line pointed the other way.
const Results = ({
  users, you, accuracy, error,
}: ResultsProps) => {
  const { signedIn } = useSelector(({ user }) => ({
    signedIn: Boolean(user.email),
  }));

  const ranked = rank(users);
  const at = ranked.findIndex(({ id }) => id === you);
  const mine = ranked[at];

  // the lane next to yours: the one ahead, or — if you won it — the one behind, since the
  // sentence is worth saying in both directions and there is nobody ahead of first
  const neighbour = ranked[at > 0 ? at - 1 : 1];

  const gap = mine?.time && neighbour?.time
    ? Math.abs(mine.time - neighbour.time)
    : null;

  return (
    <div className={styles.results}>
      {gap !== null && (
        <p className={styles.gap}>
          {at > 0 ? 'Behind' : 'Ahead of'} {neighbour.name} by {(gap / 1000).toFixed(1)}s
        </p>
      )}

      {accuracy !== null && (
        <p className={styles.accuracy}>{accuracy}% of your keystrokes were right</p>
      )}

      {/* what an account buys, said once and as an offer. an anonymous racer keeps their animal
          and their result on this screen either way — what they do not keep is the row */}
      {!signedIn && (
        <p className={styles.keep}>
          <Link to="/authorization/sign-in">Sign in</Link> to keep your races.
        </p>
      )}

      {error && <p className={styles.error}>{error}.</p>}
    </div>
  );
};

export default Results;
