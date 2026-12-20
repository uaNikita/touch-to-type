import classNames from 'classnames';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import type { LinkProps } from 'react-router';

import Link from '../Link';

import Arc from './Arc';
import styles from './button.module.scss';

interface Extras {
  // the spinner in place of the label, and — on a <button> — the press taken away with it.
  // the two always meant the same thing and were passed separately, so three call sites
  // showed a spinner on a control that could still be pressed again underneath it
  isLoader?: boolean;
}

// `to` is the whole discriminant: a button that navigates is drawn exactly like one that
// acts, so it belongs to this component rather than to a hand-applied `.button` class on a
// <Link> — which is what _button.scss's opening comment was apologising for
type PlainButton = Extras & ComponentPropsWithoutRef<'button'> & { to?: never };
type LinkButton = Extras & LinkProps;

const classesOf = ({ className, isLoader }: Extras & { className?: string }) => classNames(
  'button',
  className,
  styles.button,
  { [styles.loading]: isLoader },
);

// the label and the spinner that stands in for it. written once, because the two elements
// below are the same drawing and differ only in which one they are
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
