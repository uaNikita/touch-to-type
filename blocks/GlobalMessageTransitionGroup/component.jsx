import React from 'react';

import GlobalMessage from './GlobalMessage/container';

// keyed on the message so a new one remounts and restarts its auto-close timer
const GlobalMessageTransitionGroup = ({ message }) => (
  message ? <GlobalMessage key={message} /> : null
);

export default GlobalMessageTransitionGroup;
