import classNames from 'classnames';
import type { ComponentPropsWithoutRef } from 'react';
import { Link, type LinkProps } from 'react-router';

import Loader from '../Loader';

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
type ButtonProps =
  | (Extras & ComponentPropsWithoutRef<'button'> & { to?: never })
  | (Extras & LinkProps);

const Button = (props: ButtonProps) => {
  const classes = classNames('button', props.className, styles.button, {
    [styles.loading]: props.isLoader,
  });

  const inner = (
    <>
      <span className={styles.content}>
        {props.children}
      </span>
      <Loader className={styles.loader} size={20} />
    </>
  );

  if (props.to !== undefined) {
    const { isLoader, className, children, ...rest } = props;

    return (
      <Link {...rest} className={classes}>
        {inner}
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
      className={classes}
      disabled={disabled || isLoader}
    >
      {inner}
    </button>
  );
};

export default Button;
