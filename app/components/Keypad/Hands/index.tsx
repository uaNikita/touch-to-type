import { useId } from 'react';

import { HANDS, HOME_Y, KNUCKLES, RIDGES } from './outline';

import styles from './hands.module.scss';

// where the hands go while the line is veiled: on the home row, in frosted glass. a visitor who
// has stepped away from the line is the one with a moment to look down at the board, and the
// resting position is the thing worth seeing there. nothing is written on the glass — the letters
// on the fingertips are the home keys' own labels, which the board lifts above it
const Hands = () => {
  const id = useId();

  return (
    <svg
      className={styles.hands}
      viewBox="0 0 840 290"
      style={{ clipPath: `path('${HANDS}')` }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}fade`} gradientUnits="userSpaceOnUse" y1="292" y2="362" x2="0">
          <stop offset="0" />
          <stop offset="1" stopOpacity="0" />
        </linearGradient>
        {/* sized by hand: the default region is the viewBox's, which ends at the board */}
        <mask
          id={`${id}wrists`}
          className={styles.fade}
          maskUnits="userSpaceOnUse"
          width="840"
          height="420"
        >
          <rect width="840" height="420" fill={`url(#${id}fade)`} />
        </mask>
      </defs>

      <g mask={`url(#${id}wrists)`}>
        <path className={styles.glass} d={HANDS} />
        <path className={styles.rim} d={HANDS} />
        <path className={styles.knuckles} d={KNUCKLES} />
        <path className={styles.contour} d={HANDS} />
      </g>

      {RIDGES.map(x => (
        <line
          key={x}
          className={styles.ridge}
          x1={x - 5}
          x2={x + 5}
          y1={HOME_Y + 15}
          y2={HOME_Y + 15}
        />
      ))}
    </svg>
  );
};

export default Hands;
