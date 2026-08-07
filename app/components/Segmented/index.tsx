import classNames from 'classnames';

import styles from './segmented.module.scss';

interface Option<T extends string | number | boolean> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string | number | boolean> {
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  // what the group is, for anyone not seeing the label beside it
  name: string;
}

// the design's segmented control: a quiet track with one lifted capsule, and the shape every
// choice of two to four options is made with. it is not a form control — these settings apply
// as they are pressed, so there is nothing to submit and no validity to hold
const Segmented = <T extends string | number | boolean>({
  value, options, onChange, name,
}: SegmentedProps<T>) => (
  <span className={styles.root} role="group" aria-label={name}>
    {options.map(option => (
      <button
        key={String(option.value)}
        type="button"
        aria-pressed={option.value === value}
        className={classNames(styles.option, {
          [styles.active]: option.value === value,
        })}
        onClick={() => onChange(option.value)}
      >
        {option.label}
      </button>
    ))}
  </span>
);

export default Segmented;
