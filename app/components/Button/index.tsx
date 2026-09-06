import classNames from 'classnames';
import type { ComponentPropsWithoutRef } from 'react';

import Loader from '../Loader';

import styles from './button.module.scss';

interface ButtonProps extends ComponentPropsWithoutRef<'button'> {
  // the spinner in place of the label, and the press taken away with it. the two always meant
  // the same thing and were passed separately, so three call sites showed a spinner on a
  // control that could still be pressed again underneath it
  isLoader?: boolean;
}

const Button = ({
  className,
  children,
  isLoader,
  disabled,
  ...rest
}: ButtonProps) => (
  <button
    type="button"
    {...rest}
    className={classNames('button', className, styles.button, {
      [styles.loading]: isLoader,
    })}
    disabled={disabled || isLoader}
  >
    <span className={styles.content}>
      {children}
    </span>
    <Loader className={styles.loader} size={20} />
  </button>
);

export default Button;
