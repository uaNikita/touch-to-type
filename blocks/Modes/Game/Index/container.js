import connect from 'ReduxUtils/react';

import Component from './component';

const mapStateToProps = ({ user, main }) => ({
  keyboard: user.keyboard,
  sessionStart: main.sessionStatistic.start,
});

const mapActionsToProps = ({
  setStartTypingTime,
  zeroingStatic,
  typeChar,
  setCharToType,
  addTouch,
  processAddStatistic,
}) => ({
  setStartTypingTime,
  zeroingStatic,
  typeChar,
  setCharToType,
  addTouch,
  processAddStatistic,
});

export default connect(
  mapStateToProps,
  mapActionsToProps,
)(Component);
