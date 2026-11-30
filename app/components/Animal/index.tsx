import { createElement } from 'react';

import animals from 'constants/animals.json';

// one of the forty drawings in constants/animals.json, by name.
//
// this is a wrapper component where the icons rule says there should not be one, and the reason
// is that lucide's rule does not reach here: an icon is `import { Flag }`, chosen where it is
// drawn, and an animal is chosen by the *server* — the name arrives over a socket, and there is
// no way to import a component by a string. so the drawing has to be data, and something has to
// turn data into elements.
//
// it is inlined rather than fetched from public/images/ for what `currentColor` then buys: the
// lane's own colour reaches the animal by plain inheritance, so which lane is yours and which
// theme is on are both already answered, with no mask to maintain and nothing that silently
// paints a solid square where `mask-image` is not supported. the cost is ~45 kB of path data in
// the chunk, which only a visitor who opens the Race section loads.
//
// the shapes carry react's own attribute spelling (`fillRule`), so they spread straight onto an
// element. the cast below is where json's inferred type meets that and it has to go through
// `unknown`: a json array is an array, and no annotation makes tsc read `["path", {…}]` back as
// a two-element tuple. one cast, at the one boundary where nothing but the wiring can be wrong —
// `constants/race.test.ts` is what checks the data behind it.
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

  // a name off a socket is not proof there is a drawing for it. the lane is better empty than
  // broken, and `constants/race.test.ts` is what says the forty we do ship are all here
  if (!drawing) {
    return null;
  }

  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      // it is a drawing of the racer, not a control or a label: the name is beside it on the
      // lane, and reading the species out again would be the same thing twice
      aria-hidden="true"
    >
      <g transform={drawing.transform}>
        {drawing.shapes.map(([tag, attrs], index) => createElement(tag, { key: index, ...attrs }))}
      </g>
    </svg>
  );
};

export default Animal;
