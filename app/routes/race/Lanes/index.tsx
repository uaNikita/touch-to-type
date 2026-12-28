import classnames from 'classnames';
import { Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import {
  LANES, cpm, rank, wpm,
} from 'constants/race';
import { useFigures } from 'components/Metrics/hints';
import useRacerName from '../useRacerName';
import Runner from './Runner';

import type { RaceUser } from '../types';

import styles from './lanes.module.scss';

interface LanesProps {
  users: RaceUser[];
  you: string;
  // the text every racer was handed, which is what turns a progress into a speed
  textLength: number;
  // how long the race has been running, as of the last thing the server said, or null before the
  // gun. it arrives rather than being read off the clock here, so a lane's speed is exactly as old
  // as the broadcast that moved it
  elapsed: number | null;
  // whether the gun has gone. before it a lane is a name and a road, since a speed is
  // something a race produces
  started: boolean;
  finished: boolean;
}

// the three metals, as strokes. the cup is the only coloured thing in a caption
const METALS = [styles.gold, styles.silver, styles.bronze];

// the lanes are the screen: waiting, racing and finished are what happens in them rather
// than three screens of their own. each lane is a road across the whole column with the
// animal on it and a caption under it: the longer the road, the smaller a gap between two
// racers the eye can still see.
//
// mid-race a lane says as little as it can: the visitor is reading the text, and a glance at the
// lanes asks who is ahead, which the animals already answer. so a place and somebody else's errors
// wait for that racer's finish, and the flag brings back whatever is still held.
const Lanes = ({
  users, you, textLength, elapsed, started, finished,
}: LanesProps) => {
  const { t } = useTranslation();
  const nameOf = useRacerName();
  // a lane reads speed in the visitor's unit, whole either way
  const { unit } = useFigures();
  const perMinute = unit === 'cpm' ? cpm : wpm;

  const ranked = rank(users);

  // a lane's place is its place in the ranking, wherever the row itself sits. the rows keep the
  // server's order while the race is on, since lanes swapping under you mid-word are one more thing
  // to follow, and are sorted once at the flag
  const place = (id: string) => ranked.findIndex(racer => racer.id === id) + 1;

  const speed = ({ time, progress }: RaceUser) => {
    if (time) {
      return perMinute(textLength, time);
    }

    // they are still going, so it is the race's clock against what they have typed of the
    // text. not past the flag: whoever is still short of it then stopped somewhere, and the
    // clock ran on without them
    if (!finished && elapsed && elapsed > 0 && progress > 0) {
      return perMinute(progress * textLength, elapsed);
    }

    return null;
  };

  const rows = finished ? ranked : users;

  // which of the four racer colours a lane wears. it is the position the server sent them in
  // rather than the row's position on screen, because the rows are re-sorted at the flag and a
  // lane changing colour there would read as a different racer. yours is gold, so you are left
  // out of the count: counted in, five racers would wrap round four colours and two of the
  // others would come out the same
  const others = users.filter(racer => racer.id !== you);
  const lane = (id: string) => others.findIndex(racer => racer.id === id) % 4;

  // one empty lane beside you reads as room for somebody; two read as nobody came. so the
  // field is drawn at `LANES` and grows from there, which makes it jump for a third
  // racer: rare, and good news.
  //
  // a seat nobody took stays until the flag: gone at the gun, it pulls the text up from under
  // eyes that have just started reading it
  const open = finished ? 0 : Math.max(0, LANES - users.length);

  return (
    <div className={styles.lanes}>
      {rows.map(racer => {
        const {
          id, animal, progress, errors, time, dropped,
        } = racer;

        const at = place(id);
        const done = time !== undefined;
        const perMinuteValue = speed(racer);

        return (
          <div
            key={id}
            className={classnames(styles.lane, { [styles.you]: id === you })}
            data-lane={lane(id)}
          >
            <span className={styles.track}>
              <span className={styles.fill} style={{ width: `${progress * 100}%` }} />

              <Runner
                animal={animal}
                progress={progress}
                textLength={textLength}
                started={started}
                over={done || finished || Boolean(dropped)}
                won={done && at === 1}
              />
            </span>

            <div className={styles.caption}>
              <span className={styles.pos}>
                {/* the cup goes up with the racer's own finish rather than with the flag: anybody
                    still typing can only finish later, so their place is final. no cup in a race of
                    one: a gold trophy for beating nobody makes a visitor trust the rest of the
                    screen less */}
                {done && at < 4 && users.length > 1 && (
                  <Trophy className={classnames(styles.cup, METALS[at - 1])} />
                )}
                {(done || finished) && at}
              </span>

              <span className={styles.name}>
                {nameOf(racer)}
                {/* they went away mid-race. the lane and what they had typed of it stay, and this
                    is why it stopped moving */}
                {dropped && <span className={styles.note}>{t('race.lanes.left')}</span>}
              </span>

              {/* a racer who stopped somewhere along the text has no speed to give, so how far they
                  got stands in for it, as a per cent with no unit */}
              <span className={styles.figure}>
                {perMinuteValue !== null && (
                  <>
                    {perMinuteValue}
                    <span className={styles.unit}>{t(`units.${unit}`)}</span>
                  </>
                )}
                {perMinuteValue === null && finished && (
                  <span className={styles.quiet}>{`${Math.round(progress * 100)}%`}</span>
                )}
              </span>

              {/* your own are there from the gun, since nothing else on the screen counts them */}
              <span className={styles.figure}>
                {started && (id === you || done || finished) && (
                  <>
                    {errors}
                    <span className={styles.unit}>{t('race.lanes.errors', { count: errors })}</span>
                  </>
                )}
              </span>
            </div>
          </div>
        );
      })}

      {/* an empty seat, drawn as a lane: an empty road says what is being waited for */}
      {Array.from({ length: open }, (item, index) => (
        <div key={`open-${index}`} className={classnames(styles.lane, styles.open)}>
          <span className={styles.track} />
          <div className={styles.caption}>
            <span className={styles.pos} />
            {/* nobody can sit in it once the gun has gone, so it stops saying so */}
            <span className={styles.name}>{!started && t('race.lanes.open')}</span>
          </div>
        </div>
      ))}
    </div>
  );
};

export default Lanes;
