import classnames from 'classnames';
import { Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import {
  LANES, cpm, rank, wpm,
} from 'constants/race';
import Animal from 'components/Animal';
import { useFigures } from 'components/Metrics/hints';
import useRacerName from '../useRacerName';

import type { RaceUser } from '../types';

import styles from './lanes.module.scss';

interface LanesProps {
  users: RaceUser[];
  you: string;
  // the text every racer was handed, which is what turns a progress into a speed. the client
  // knows it because it is the text in front of it — nothing has to be sent for this
  textLength: number;
  // how long the race has been running, as of the last thing the server said, or null before
  // the gun. it arrives rather than being read off the clock here, so a lane's speed is as old
  // as the broadcast that moved it and no older
  elapsed: number | null;
  // whether there is a standing yet. before the gun every number on the track is a dash: a
  // place and a speed are things a race produces, and nothing has happened yet
  started: boolean;
  finished: boolean;
}

// the three metals, as strokes. the cup is the only thing on a placed row that is coloured —
// a filled ribbon would shout over the lanes it is sitting in
const METALS = [styles.gold, styles.silver, styles.bronze];

// the lanes, and they are the screen: waiting, racing and finished are what happens in them
// rather than three screens of their own. that is why this draws all three — the columns never
// move, so nothing about the table jumps at the gun or at the flag.
//
// the empty seats are drawn too, while the race is still open. a racer arriving then fills a
// row that was already there instead of pushing the text and the keyboard down the page.
const Lanes = ({
  users, you, textLength, elapsed, started, finished,
}: LanesProps) => {
  const { t } = useTranslation();
  const nameOf = useRacerName();
  // a lane reads speed in the locale's unit, whole either way: the column is a number wide
  const perMinute = useFigures().cpm ? cpm : wpm;

  const ranked = rank(users);

  // a lane's place is its place in the ranking, wherever the row itself sits. the rows are left
  // in the order the server sent them while the race is on — a table whose rows swap under you
  // mid-word is one more thing to follow — and sorted once at the flag, when it is a result
  const place = (id: string) => ranked.findIndex(racer => racer.id === id) + 1;

  const speed = ({ time, progress }: RaceUser) => {
    if (time) {
      return `${perMinute(textLength, time)}`;
    }

    // they are still going, so it is the race's clock against what they have typed of the text.
    // not past the flag: whoever is still short of it then stopped somewhere, and dividing what
    // they typed by a clock that ran on without them is a speed nobody ran at
    if (!finished && elapsed && elapsed > 0 && progress > 0) {
      return `${perMinute(progress * textLength, elapsed)}`;
    }

    return null;
  };

  const rows = finished ? ranked : users;

  // which of the four racer colours a lane wears. it is the position the server sent them in —
  // join order — rather than the row's position on screen, because the rows are re-sorted at
  // the flag and a lane changing colour there would be a different racer as far as the eye is
  // concerned. yours is gold, so you are left out of the count: counted in, five racers wrapped
  // round four colours and two of the others came out the same
  const others = users.filter(racer => racer.id !== you);
  const lane = (id: string) => others.findIndex(racer => racer.id === id) % 4;

  // one empty lane beside you reads as room for somebody; two read as nobody came. so the table
  // is drawn at `LANES` and grows from there — which means the seat is only waiting in advance
  // for the second racer, and a third makes the table jump. that is the right way round: the
  // jump is rare and it is good news
  const open = started ? 0 : Math.max(0, LANES - users.length);

  // the cup room in the place column is reserved at the gun rather than when the first cup
  // appears: they go up one racer at a time, and a column widening under them would move every
  // lane on the screen mid-word
  return (
    <div className={classnames(styles.lanes, { [styles.placed]: started && users.length > 1 })}>
      <div className={classnames(styles.lane, styles.head)}>
        <span className={styles.label}>{t('race.lanes.place')}</span>
        <span className={styles.label}>{t('race.lanes.racer')}</span>
        <span className={styles.label}>{t('race.lanes.progress')}</span>
        {/* the unit alone: the column is a number wide, and "Speed, wpm" wraps in it */}
        <span className={classnames(styles.label, styles.figure)}>{t('race.lanes.speed')}</span>
        <span className={classnames(styles.label, styles.figure)}>{t('race.lanes.errors')}</span>
      </div>

      {rows.map(racer => {
        const {
          id, animal, progress, errors, time, dropped,
        } = racer;

        const at = place(id);
        const wpmValue = speed(racer);

        return (
          <div
            key={id}
            className={classnames(styles.lane, { [styles.you]: id === you })}
            data-lane={lane(id)}
          >
            <span className={styles.pos}>
              {/* the cup goes up with the racer's own finish rather than with the flag: their
                  place is final the moment they cross the line, since anybody still typing can
                  only finish later, and `rank` puts a later time behind an earlier one.

                  no cup in a race of one though — a gold trophy for beating nobody is the kind
                  of flattery that makes a visitor trust the rest of the screen less */}
              {time !== undefined && at < 4 && users.length > 1 && (
                <Trophy className={classnames(styles.cup, METALS[at - 1])} />
              )}
              {started ? at : '—'}
            </span>

            <span className={styles.name}>
              {nameOf(racer)}
              {/* they went away mid-race. the lane and what they had typed of it stay, since
                  that is a fact about the race — this is why it stopped moving */}
              {dropped && <span className={styles.note}>{t('race.lanes.left')}</span>}
            </span>

            <span className={styles.track}>
              <span className={styles.fill} style={{ width: `${progress * 100}%` }} />

              {/* the drawing is inline, so it takes the lane's own colour — ink for the field
                  and gold for yours, both from the rule beside .you. a background-image is a
                  separate document and can be handed no colour at all */}
              <span
                className={styles.mark}
                // inside the track rather than centred on the point — the stylesheet says why
                style={{ left: `calc(${progress} * (100% - var(--mark)))` }}
              >
                <Animal name={animal} className={styles.animal} />
              </span>
            </span>

            {/* a racer who stopped somewhere along the text has no speed to give, and how far
                they got is the whole of what there is to say. the per cent sign is what tells
                the two apart in one column */}
            <span className={classnames(styles.figure, { [styles.quiet]: !time && finished })}>
              {wpmValue ?? (finished ? `${Math.round(progress * 100)}%` : '—')}
            </span>

            <span className={styles.figure}>{started ? errors : '—'}</span>
          </div>
        );
      })}

      {/* an empty seat. it is a lane rather than a gap because the field is what the screen is,
          and three of them waiting says what is being waited for */}
      {Array.from({ length: open }, (item, index) => (
        <div key={`open-${index}`} className={classnames(styles.lane, styles.open)}>
          <span className={styles.pos}>—</span>
          <span className={styles.name}>{t('race.lanes.open')}</span>
          <span className={classnames(styles.track, styles.empty)} />
          <span className={styles.figure}>—</span>
          <span className={styles.figure}>—</span>
        </div>
      ))}
    </div>
  );
};

export default Lanes;
