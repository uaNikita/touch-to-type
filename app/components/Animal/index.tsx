import { createElement } from 'react';

import animals from 'constants/animals.json';

// one of the forty drawings in constants/animals.json, by name.
//
// a wrapper component where the icons rule says there should not be one: an icon is `import { Flag
// }`, chosen where it is drawn, and an animal is chosen by the *server*, whose name for it arrives
// over a socket. so the drawing has to be data, and something has to turn data into elements.
//
// inlined rather than fetched from public/ for what `currentColor` buys: the lane's own colour
// reaches the animal by plain inheritance, in either theme. the cost is ~45 kB of path data in the
// chunk, which only a visitor who opens the Race section loads.
//
// the shapes carry react's own attribute spelling (`fillRule`), so they spread straight onto an
// element. the cast below goes through `unknown` because tsc reads a json array as an array, never
// as a two-element tuple; `constants/race.test.ts` checks the data behind it
type Shape = [tag: 'path' | 'ellipse' | 'circle', attrs: Record<string, string | number>];

interface Drawing {
  transform: string;
  shapes: Shape[];
}

const drawings = animals as unknown as Record<string, Drawing>;

interface AnimalProps {
  name: string;
  className?: string;
}

const Animal = ({ name, className }: AnimalProps) => {
  const drawing = drawings[name];

  // a name off a socket is not proof there is a drawing for it, and the lane is better empty than
  // broken. `constants/race.test.ts` checks that the forty we ship are all here
  if (!drawing) {
    return null;
  }

  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      // the racer's name is beside it on the lane, and reading the species out again
      // would be the same thing twice
      aria-hidden="true"
    >
      <g transform={drawing.transform}>
        {drawing.shapes.map(([tag, attrs], index) => createElement(tag, { key: index, ...attrs }))}
      </g>
    </svg>
  );
};

export default Animal;
