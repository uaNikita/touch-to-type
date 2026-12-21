import { capitalOf } from 'constants/learn';

import styles from './join.module.scss';

// the sizes are the drawing's own, in px like the keyboard's
const CAP = 24;
const GAP = 5;
const TRAVEL = 3;
const TOP = 9;
const EDGE = 1;

// a join drawn as its keys: a cap to a letter and an arc from each to the next, pressed in the
// order they are typed, as many times as the lesson asks for it. the sentence beside it says what
// it is, so it is hidden from a screen reader
const Join = ({ letters }: { letters: string }) => {
  const caps = [...letters].map(capitalOf);
  const width = caps.length * CAP + (caps.length - 1) * GAP + 2 * EDGE;
  const height = TOP + CAP + TRAVEL + EDGE;

  return (
    <svg
      className={styles.root}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden
    >
      {caps.map((letter, index) => {
        const x = EDGE + index * (CAP + GAP);
        const middle = x + CAP / 2;

        return (
          // a join may hold a letter twice, and the list is never reordered
          <g key={index} style={{ '--turn': index } as React.CSSProperties}>
            {index > 0 && (
              <path
                className={styles.arc}
                d={`M${middle - CAP - GAP + 3} ${TOP - 3} Q${middle - (CAP + GAP) / 2} ${-TOP / 2} ${middle - 3} ${TOP - 3}`}
              />
            )}
            <rect className={styles.skirt} x={x} y={TOP + TRAVEL} width={CAP} height={CAP} rx={5} />
            <g className={styles.face}>
              <rect x={x} y={TOP} width={CAP} height={CAP} rx={5} />
              <text x={middle} y={TOP + CAP / 2}>{letter}</text>
            </g>
          </g>
        );
      })}
    </svg>
  );
};

export default Join;
