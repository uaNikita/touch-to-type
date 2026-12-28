import classNames from 'classnames';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import type { LinkProps } from 'react-router';

import Link from '../Link';

import Arc from './Arc';
import styles from './button.module.scss';

interface Extras {
  // the spinner in place of the label, and on a <button> the press taken away with it: a spinner
  // over a control that can still be pressed invites a second submit
  isLoader?: boolean;
}

// `to` is the whole discriminant: a button that navigates is drawn exactly like one that acts, so
// it is this component too rather than a `.button` class on a <Link>
type PlainButton = Extras & ComponentPropsWithoutRef<'button'> & { to?: never };
type LinkButton = Extras & LinkProps;

const classesOf = ({ className, isLoader }: Extras & { className?: string }) => classNames(
  'button',
  className,
  styles.button,
  { [styles.loading]: isLoader },
);

// the label and the spinner that stands in for it, the same in both of the elements below
const Inner = ({ children }: { children?: ReactNode }) => (
  <>
    <span className={styles.content}>
      {children}
    </span>
    <span className={styles.loader}>
      <Arc />
    </span>
  </>
);

const Button = (props: PlainButton | LinkButton) => {
  if (props.to !== undefined) {
    const {
      isLoader, className, children, ...rest
    } = props;

    return (
      <Link {...rest} className={classesOf({ className, isLoader })}>
        <Inner>{children}</Inner>
      </Link>
    );
  }

  const {
    isLoader, className, children, disabled, ...rest
  } = props;

  return (
    <button
      type="button"
      {...rest}
      className={classesOf({ className, isLoader })}
      disabled={disabled || isLoader}
    >
      <Inner>{children}</Inner>
    </button>
  );
};

export default Button;
