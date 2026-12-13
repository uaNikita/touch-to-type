import { Trans, useTranslation } from 'react-i18next';

import Link from 'components/Link';
import { useLocale } from 'components/useLocale';
import { fixed } from 'constants/i18n';
import { accuracyOf } from 'constants/metrics';
import { rank } from 'constants/race';
import { useSelector } from 'store/react';

import raceRefusal from '../refusal';
import useRacerName from '../useRacerName';
import type { RaceUser } from '../types';

import styles from './results.module.scss';

interface ResultsProps {
  users: RaceUser[];
  you: string;
  // the text every racer was handed, which is what turns a lane's progress back into a number
  // of characters — see the accuracy below
  textLength: number;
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
  users, you, textLength, error,
}: ResultsProps) => {
  const { t } = useTranslation();
  const locale = useLocale();
  const nameOf = useRacerName();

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

  // the one figure the lanes do not print, worked out from two they do: how much of the text
  // this racer got through, and how many typos they reported on the way up. the server never
  // saw a typo as text, so those two *are* the accounting — this is not a second one.
  //
  // it used to be snapshotted out of `main.sessionStatistic` at the flag, and had to be: the
  // session statistic is zeroed as the typing surface unmounts, which is exactly what putting
  // this screen up does. reading it off the race instead is what lets the line survive a reload
  // along with the rest of the result
  const landed = mine ? Math.round(mine.progress * textLength) : 0;
  const mistakes = mine?.errors ?? 0;

  // and nobody who never pressed a key is told that all of their keystrokes were right
  const accuracy = landed + mistakes > 0
    ? Math.round(accuracyOf(landed, mistakes))
    : null;

  return (
    <div className={styles.results}>
      {gap !== null && (
        <p className={styles.gap}>
          {t(at > 0 ? 'race.results.behind' : 'race.results.ahead', {
            name: nameOf(neighbour),
            gap: fixed(locale, gap / 1000, 1),
          })}
        </p>
      )}

      {accuracy !== null && (
        <p className={styles.accuracy}>{t('race.results.accuracy', { accuracy })}</p>
      )}

      {/* what an account buys, said once and as an offer. an anonymous racer keeps their animal
          and their result on this screen either way — what they do not keep is the row */}
      {!signedIn && (
        <p className={styles.keep}>
          <Trans
            i18nKey="race.results.keep"
            components={{ signIn: <Link to="/authorization/sign-in" /> }}
          />
        </p>
      )}

      {error && <p className={styles.error}>{raceRefusal(t, error)}</p>}
    </div>
  );
};

export default Results;
