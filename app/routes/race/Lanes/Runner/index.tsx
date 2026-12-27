import { useEffect, useRef, useState } from 'react';

import type { Animal as AnimalName } from 'constants/race';
import Animal from 'components/Animal';

import type { AnimalState } from 'components/Animal/drawings';
import { nextGait, paceOf, startGait } from './gait';

import styles from './runner.module.scss';

// the ones that fly or swim: they hang in the air by moving, so a tired one never holds still
const AFLOAT: readonly string[] = [
  'pelican', 'heron', 'toucan', 'hoopoe', 'kestrel', 'magpie', 'puffin', 'raven', 'flamingo',
  'peacock', 'narwhal', 'seahorse', 'axolotl',
] satisfies AnimalName[];

// as often as the server says where everybody is
const TICK = 500;

// how much of the way to the new tempo one tick goes
const EASE = 0.3;

// an animation keeps its time and not its frame when its duration changes, so a new pace alone
// would throw the drawing to some other frame of the stride. stretching the time by as much
// leaves it on the frame it was on
const setPace = (mark: HTMLElement, from: number, to: number) => {
  mark.style.setProperty('--pace', String(to));

  mark.querySelector('svg')?.getAnimations({ subtree: true }).forEach(animation => {
    animation.currentTime = Number(animation.currentTime) * from / to;
  });
};

interface RunnerProps {
  animal: string;
  progress: number;
  textLength: number;
  started: boolean;
  // this racer has nothing left to type: over the line, gone, or stopped by the flag
  over: boolean;
  won: boolean;
}

// the animal on its road. where it is comes from the server twice a second and css draws the
// way between; how it runs is worked out here, and only a change of state is a render
const Runner = ({
  animal, progress, textLength, started, over, won,
}: RunnerProps) => {
  const mark = useRef<HTMLSpanElement>(null);
  const latest = useRef({ progress, over });

  const [{ tired, standing }, setManner] = useState({ tired: false, standing: true });

  useEffect(() => {
    latest.current = { progress, over };
  }, [progress, over]);

  // a racer who is over still has the last stretch of road to cover, so the clock stops with
  // the animal rather than with the typing
  const moving = started && !(over && standing);

  useEffect(() => {
    if (!moving) {
      return undefined;
    }

    let gait = startGait(performance.now(), latest.current.progress);
    let pace = 1;

    const timer = setInterval(() => {
      // react takes the drawing off the page a moment before it runs the cleanup below
      if (!mark.current) {
        return;
      }

      gait = nextGait(gait, performance.now(), latest.current.progress);

      const target = latest.current.over ? 1 : paceOf(gait.speed, textLength);
      const next = pace + (target - pace) * EASE;

      setPace(mark.current, pace, next);
      pace = next;

      setManner(was => (
        was.tired === gait.tired && was.standing === gait.standing
          ? was
          : { tired: gait.tired, standing: gait.standing }
      ));
    }, TICK);

    return () => clearInterval(timer);
  }, [moving, textLength]);

  let state: AnimalState = 'ready';

  if (won) {
    state = 'joy';
  }
  else if (started) {
    state = over || tired ? 'tired' : 'run';
  }

  // walking on the spot is what a tired animal would otherwise do
  const still = state === 'tired' && standing && !AFLOAT.includes(animal);

  return (
    <span
      className={styles.runner}
      // a share of the road less the drawing, so the animal is whole at both ends and its nose
      // claims no progress the fill below it does not show
      style={{ transform: `translateX(calc(${progress} * (100cqw - var(--mark))))` }}
    >
      <span ref={mark} className={still ? styles.still : undefined}>
        <Animal name={animal} state={state} className={styles.animal} />
      </span>
    </span>
  );
};

export default Runner;
