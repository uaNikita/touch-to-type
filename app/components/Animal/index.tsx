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
// paints a solid square where `mask-image` is not supported. the cost is ~230 kB of path data
// in a chunk of its own (~80 kB gzipped), which only a visitor who opens the Race section loads.
//
// the first path of a drawing is the whole animal in the lane's colour, and the rest are its
// light and shadow: black and white, mostly see-through. that is why they may name a colour
// outside _tokens.scss — they darken and lighten whatever colour is under them, in either theme
interface Shape {
  d: string;
  // react's own spelling, so a shape spreads straight onto the element
  fillRule?: 'evenodd';
  fill?: string;
  opacity?: string;
}

const drawings = animals as Record<string, Shape[]>;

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
      {drawing.map((shape, index) => <path key={index} {...shape} />)}
    </svg>
  );
};

export default Animal;
