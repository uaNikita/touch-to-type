import { Link } from 'react-router';
import classnames from 'classnames';

import { ordinal, rank } from 'constants/race';
import { useSelector } from 'store/react';
import Animal from 'components/Animal';

import useQuickStart from '../../useQuickStart';

import type { RaceUser } from '../types';

import styles from './results.module.scss';

interface ResultsProps {
  users: RaceUser[];
  you: string;
  // the text every racer was handed, which is what turns a time into a speed. the client knows
  // it because it is the text in front of it — nothing has to be sent for this
  textLength: number;
  // the one figure the server has no way of knowing: it only ever saw the characters that were
  // right, since the client filters a typo out before it emits. it arrives as a number rather
  // than being read out of the store here because the session statistic is zeroed the moment
  // the typing surface unmounts, which is exactly what putting this screen up does — so it is
  // snapshotted at the flag and null after a reload, when there is honestly nothing left to say
  accuracy: number | null;
}

// mm:ss.d — a race is over in well under a minute, so a tenth of a second is the digit that
// decides two racers finishing together, and the minutes column is there for the ones that don't
const clock = (ms: number) => {
  const seconds = ms / 1000;

  return `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, '0')}`;
};

// characters per minute, the same unit the bar above the line reads out while the race is on, so
// nobody's number changes units at the flag. it is the race's own clock rather than a count of
// keystrokes, which is why it can be worked out for every racer and not just for this one
const cpm = (chars: number, ms: number) => Math.round((chars * 60000) / ms);

// what is on screen after the flag.
//
// the one rule this screen is written to is that a race may not be a place to lose. so: every
// racer keeps their name, their time and their speed, whichever place they came; nobody is
// labelled last, and there is no "you were beaten by" anywhere; and the gap shown is the gap to
// the racer *directly ahead*, which is the smallest one there is, rather than to the winner —
// four seconds off the next lane is something to have another go at, where thirty off the front
// is only something to feel about. the winner gets the same line pointed the other way.
const Results = ({
  users, you, textLength, accuracy,
}: ResultsProps) => {
  const { signedIn } = useSelector(({ user }) => ({
    signedIn: Boolean(user.email),
  }));

  const { start, error } = useQuickStart();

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
      {mine && (
        <div className={styles.mine}>
          <p className={styles.place}>
            {ordinal(at + 1)}
            <span className={styles.of}>of {ranked.length}</span>
          </p>

          <p className={styles.figures}>
            {mine.time
              ? (
                <>
                  <span>{clock(mine.time)}</span>
                  <span>{cpm(textLength, mine.time)} cpm</span>
                </>
              )
              // they stopped somewhere along the text, and how far they got is the whole of
              // what there is to say — there is no time to divide by
              : <span>{Math.round(mine.progress * 100)}% of the text</span>}

            {accuracy !== null && <span>{accuracy}% accurate</span>}
          </p>

          {gap !== null && (
            <p className={styles.gap}>
              {at > 0 ? 'Behind' : 'Ahead of'} {neighbour.name} by {(gap / 1000).toFixed(1)}s
            </p>
          )}
        </div>
      )}

      <ol className={styles.field}>
        {ranked.map((racer, index) => (
          <li
            key={racer.id}
            className={classnames(styles.row, { [styles.you]: racer.id === you })}
          >
            <span className={styles.rank}>{ordinal(index + 1)}</span>

            {/* the same drawing that was in the lane, so a row is matched to a racer by the
                picture rather than by reading four names back */}
            <Animal name={racer.animal} className={styles.animal} />

            <span className={styles.name}>
              {racer.name}
              {racer.bot && <span className={styles.pacemaker}>pacemaker</span>}
            </span>

            {racer.time
              ? (
                <>
                  <span className={styles.time}>{clock(racer.time)}</span>
                  <span className={styles.speed}>{cpm(textLength, racer.time)} cpm</span>
                </>
              )
              : (
                <span className={styles.unfinished}>
                  {Math.round(racer.progress * 100)}%
                  {racer.dropped && ' · left'}
                </span>
              )}
          </li>
        ))}
      </ol>

      <div className={styles.again}>
        <button
          type="button"
          className="button"
          onClick={start}
        >
          Race again
        </button>

        {/* what an account buys, said once and as an offer. an anonymous racer keeps their
            animal and their result on this screen either way — what they do not keep is the
            row, so this is the only thing there is to say and it is not said twice */}
        {!signedIn && (
          <p className={styles.keep}>
            <Link to="/authorization/sign-in">Sign in</Link> to keep your races.
          </p>
        )}
      </div>

      {error && <p className={styles.error}>{error}.</p>}
    </div>
  );
};

export default Results;
