import classNames from 'classnames';
import type { ComponentPropsWithoutRef } from 'react';

import Loader from '../Loader';

import styles from './button.module.scss';

interface ButtonProps extends ComponentPropsWithoutRef<'button'> {
  isLoader?: boolean;
}

const Button = ({
  className,
  children,
  isLoader,
  ...rest
}: ButtonProps) => (
  <button
    type="button"
    className={classNames('button', className, styles.button, {
      [styles.button_loader]: isLoader,
    })}
    {...rest}
  >
    <span className={styles.content}>
      {children}
    </span>
    <Loader className={styles.loader} size={20} />
  </button>
);

export default Button;
