import { useSelector } from 'ReduxUtils/react';
import GlobalMessage from './GlobalMessage/component';

// keyed on the message so a new one remounts and restarts its auto-close timer
const GlobalMessageTransitionGroup = () => {
  const message = useSelector(({ main }) => main.globalMessage);

  return message ? <GlobalMessage key={message} message={message} /> : null;
};

export default GlobalMessageTransitionGroup;
