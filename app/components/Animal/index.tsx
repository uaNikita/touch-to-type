import classnames from 'classnames';

import { useDrawing } from './drawings';

import type { AnimalState } from './drawings';

import styles from './animal.module.scss';

interface AnimalProps {
  name: string;
  // what it is doing. without one it is the still drawing, which is what a list wants
  state?: AnimalState;
  className?: string;
}

// one of the forty racers, by name: the server picks the animal and the name arrives over a
// socket, so there is nothing here to import.
//
// the svg goes into the page rather than behind an <img>, because its colour is the css `color`
// around it and its tempo is `--pace` — and neither reaches a separate document. the markup is
// our own file from public/animals, so there is nothing in it to sanitize
const Animal = ({ name, state, className }: AnimalProps) => {
  const drawing = useDrawing(name, state);

  return (
    <span
      className={classnames(styles.drawing, className)}
      // the name is written beside it, and reading the species out again would be the same twice
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: drawing ?? '' }}
    />
  );
};

export default Animal;
