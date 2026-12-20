import classNames from 'classnames';
import { Check } from 'lucide-react';

import type { ComponentProps, ReactNode } from 'react';

import styles from './checkbox.module.scss';

interface CheckboxProps extends Omit<ComponentProps<'input'>, 'type'> {
  label: ReactNode;
}

// a yes or no inside a form — a consent, a "remember me". a setting that applies as it is
// pressed is a Segmented instead, since there is nothing to submit and both answers deserve a
// name. the box is the native input with its own drawing taken away, so the keyboard, the
// label click and the screen reader all come for free; everything else an <input> takes, ref
// included, passes straight through to it
const Checkbox = ({
  label, className, disabled, ...rest
}: CheckboxProps) => (
  <label className={classNames(styles.root, { [styles.disabled]: disabled }, className)}>
    <input {...rest} type="checkbox" className={styles.box} disabled={disabled} />
    {/* the tick is a drawing over the box rather than a glyph in it, so it is lucide's like
        every other icon here */}
    <Check className={styles.tick} aria-hidden />
    <span>{label}</span>
  </label>
);

export default Checkbox;
