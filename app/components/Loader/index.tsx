import classNames from 'classnames';
import { useEffect, useState } from 'react';

import styles from './loader.module.scss';

interface LoaderProps {
  className?: string;
  // the height in px; the board is 1.6 times as wide
  size?: number;
}

// a scrap of board, in em: two staggered rows and a space bar
const ROW = 0.35;
const PITCH = 0.27;

type Cap = { left: number; top: number; width?: number };

const BOARD: Cap[] = [
  ...[0, 1, 2, 3, 4, 5].map(column => ({ left: column * PITCH, top: 0 })),
  ...[0, 1, 2, 3, 4].map(column => ({ left: 0.135 + column * PITCH, top: ROW })),
  { left: 0.4, top: ROW * 2, width: 0.79 },
];

const SPACE = BOARD.length - 1;

const between = (low: number, high: number) => low + Math.random() * (high - low);

// three to six letters, never the same key twice running
const word = () => {
  const keys: number[] = [];
  const length = 3 + Math.floor(Math.random() * 4);
  while (keys.length < length) {
    const key = Math.floor(Math.random() * SPACE);
    if (key !== keys.at(-1)) keys.push(key);
  }
  return keys;
};

// a new word every time, typed the way a person types one: the strokes are not evenly spaced,
// the space bar comes a touch late, and there is a breath before the next word. a timer rather
// than keyframes, since css can only repeat. the first render presses nothing, so the server's
// markup and the browser's agree, and asked for less motion it never starts
const usePressedKey = () => {
  const [pressed, setPressed] = useState<number | null>(null);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let timer: ReturnType<typeof setTimeout>;
    let queue: number[] = [];

    const stroke = () => {
      if (!queue.length) queue = [...word(), SPACE];
      const key = queue.shift()!;
      setPressed(key);
      timer = setTimeout(() => {
        setPressed(null);
        // a breath after a word, a beat before its space, and the letters close together
        let gap = between(30, 130);
        if (key === SPACE) gap = between(380, 650);
        else if (queue[0] === SPACE) gap = between(120, 200);
        timer = setTimeout(stroke, gap);
      }, between(70, 110));
    };

    timer = setTimeout(stroke, 200);
    return () => clearTimeout(timer);
  }, []);

  return pressed;
};

// what a page shows while it waits: a word being typed on a piece of keyboard. it fills the
// nearest positioned box and stands in its middle. the drawing says nothing to a screen reader;
// whatever is loading says so itself
const Loader = ({ className, size = 40 }: LoaderProps) => {
  const pressed = usePressedKey();

  return (
    <span className={classNames(className, styles.root)}>
      <span className={styles.board} style={{ fontSize: size }} aria-hidden>
        {BOARD.map(({ left, top, width }, index) => (
          <span
            key={index}
            className={classNames(styles.cap, { [styles.pressed]: index === pressed })}
            style={{ left: `${left}em`, top: `${top}em`, width: width && `${width}em` }}
          />
        ))}
      </span>
    </span>
  );
};

export default Loader;
