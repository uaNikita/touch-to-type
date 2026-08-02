import connect from 'ReduxUtils/connect';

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
