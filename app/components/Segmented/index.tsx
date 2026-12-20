import classNames from 'classnames';

import { radioKeyDown, tabIndexOf } from './radioGroup';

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
// as they are pressed, so there is nothing to submit and no validity to hold. to a screen
// reader and the keyboard it is a radio group; radioGroup.ts says what that takes
const Segmented = <T extends string | number | boolean>({
  value, options, onChange, name,
}: SegmentedProps<T>) => {
  const values = options.map(option => option.value);
  const onRadioKey = radioKeyDown(values, onChange);

  return (
    <span
      className={styles.root}
      role="radiogroup"
      aria-label={name}
    >
      {options.map(({ value: option, label, Icon }, index) => (
        <button
          key={String(option)}
          type="button"
          role="radio"
          aria-checked={option === value}
          tabIndex={tabIndexOf(values, value, index)}
          onKeyDown={onRadioKey}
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
};

export default Segmented;
