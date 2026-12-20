import { useId } from 'react';
import classNames from 'classnames';

import type { ReactNode } from 'react';

import styles from './radio-group.module.scss';

interface Option<T extends string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
}

interface RadioGroupProps<T extends string> {
  // what the group asks, said once over all of its options
  legend: ReactNode;
  options: Option<T>[];
  // controlled with value and onChange, or left to the browser with defaultValue
  value?: T;
  defaultValue?: T;
  onChange?: (value: T) => void;
  // the field's name when the group is part of a form; one is made up when it is not, since
  // the radios only exclude each other by sharing it
  name?: string;
  className?: string;
}

// one of several, inside a form. a setting that applies as it is pressed is a Segmented
// instead — the same question drawn as a track. these are native radios in a fieldset, so the
// legend names the group, Tab enters it once and the arrows move the choice, all without a
// line of script: Segmented had to be taught that in radioGroup.ts
const RadioGroup = <T extends string>({
  legend, options, value, defaultValue, onChange, name, className,
}: RadioGroupProps<T>) => {
  const generated = useId();
  const group = name ?? generated;

  return (
    <fieldset className={classNames(styles.root, className)}>
      <legend className={styles.legend}>{legend}</legend>

      {options.map(option => (
        <label
          key={option.value}
          className={classNames(styles.choice, { [styles.disabled]: option.disabled })}
        >
          <input
            type="radio"
            className={styles.radio}
            name={group}
            value={option.value}
            checked={value === undefined ? undefined : value === option.value}
            defaultChecked={defaultValue === undefined ? undefined : defaultValue === option.value}
            disabled={option.disabled}
            onChange={() => onChange?.(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
};

export default RadioGroup;
