import React from 'react';
import classNames from 'classnames';

import Loader from '../Loader/component';

import styles from './button.module.styl';

const Button = ({
  className,
  children,
  isLoader,
  ...rest
}) => (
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
