import React from 'react';
import { TransitionGroup, CSSTransition } from 'react-transition-group';

import styles from './save-loader.module.styl';

const Block = ({ show }) => (
  <TransitionGroup component={null}>
    {show && (
      <CSSTransition
        classNames={{
          enter: styles['root-enter'],
          enterActive: styles['root-enter-active'],
          exit: styles['root-exit'],
          exitActive: styles['root-exit-active'],
        }}
        timeout={{
          enter: 300,
          exit: 1300,
        }}
        mountOnEnter
        unmountOnExit
      >
        <span className={`field__wrapper_async ${styles.root}`} />
      </CSSTransition>
    )}
  </TransitionGroup>
);

export default Block;
