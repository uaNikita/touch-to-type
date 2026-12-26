// how a racer is running, worked out from where they were over the last few seconds. the client
// keeps this on its own clock because the server sends nothing while the whole field stands
// still, which is exactly when an animal has to notice that it stopped.

import { CHARS_PER_WORD } from 'constants/metrics';

// what "lately" is. a lane moves in half-second steps of a few characters, so anything shorter
// reads the steps rather than the speed
const WINDOW = 3000;

// two lines rather than one, as shares of the racer's own average: a speed wandering about a
// single line would flip the drawing back and forth
const FLAGGING = 0.6;
const RECOVERED = 0.85;

// how long the speed has to stay past a line. tiring is slow, so a glance at a hard word does
// not cost anything, and coming back is quick, because it is good news
const FLAG_MS = 3000;
const RECOVER_MS = 1000;

// a slow typist leaves a second between characters and is still moving
const REST_MS = 1500;

const MIN_PACE = 0.5;

interface Sample {
  at: number;
  progress: number;
}

export interface Gait {
  // where the average is measured from
  start: Sample;
  trail: Sample[];
  tired: boolean;
  // when the speed went past the line that would change `tired`, or null while it has not
  crossedAt: number | null;
  movedAt: number | null;
  standing: boolean;
  // the progress made per millisecond, lately
  speed: number;
}

const speedBetween = (from: Sample, to: Sample) => (
  to.at > from.at ? (to.progress - from.progress) / (to.at - from.at) : 0
);

export const startGait = (at: number, progress: number): Gait => ({
  start: { at, progress },
  trail: [{ at, progress }],
  tired: false,
  crossedAt: null,
  movedAt: null,
  standing: true,
  speed: 0,
});

export const nextGait = (gait: Gait, at: number, progress: number): Gait => {
  const now = { at, progress };
  const trail = [...gait.trail, now];

  // the first sample stays at least a window old, however late the timer behind this fired
  while (at - trail[1].at >= WINDOW) {
    trail.shift();
  }

  const speed = speedBetween(trail[0], now);
  const average = speedBetween(gait.start, now);

  // `<=` so that a racer who has typed nothing at all tires as well: both sides are zero then
  const crossed = gait.tired
    ? speed > average * RECOVERED
    : speed <= average * FLAGGING;

  const crossedAt = crossed ? gait.crossedAt ?? at : null;

  const turned = crossedAt !== null
    && at - crossedAt >= (gait.tired ? RECOVER_MS : FLAG_MS);

  const movedAt = progress > gait.trail[gait.trail.length - 1].progress ? at : gait.movedAt;

  return {
    start: gait.start,
    trail,
    tired: turned ? !gait.tired : gait.tired,
    crossedAt: turned ? null : crossedAt,
    movedAt,
    standing: movedAt === null || at - movedAt >= REST_MS,
    speed,
  };
};

// a speed as the tempo the drawings take: 1 is sixty words a minute
export const paceOf = (speed: number, textLength: number) => (
  Math.max(MIN_PACE, speed * textLength * 1000 / CHARS_PER_WORD)
);
