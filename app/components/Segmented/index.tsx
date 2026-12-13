import classNames from 'classnames';

import styles from './segmented.module.scss';

import type { LucideIcon } from 'lucide-react';

interface Option<T extends string | number | boolean> {
  value: T;
  label: string;
  // drawn in place of the label, which then becomes the option's name and its tooltip
  Icon?: LucideIcon;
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
    {options.map(({ value: option, label, Icon }) => (
      <button
        key={String(option)}
        type="button"
        aria-pressed={option === value}
        aria-label={Icon && label}
        title={Icon && label}
        className={classNames(styles.option, {
          [styles.active]: option === value,
          [styles.icon]: Icon,
        })}
        onClick={() => onChange(option)}
      >
        {Icon ? <Icon /> : label}
      </button>
    ))}
  </span>
);

export default Segmented;
