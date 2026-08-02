import connect from 'ReduxUtils/connect';

import Component from './component';

const mapStateToProps = ({ user, race }) => ({
  keyboard: user.keyboard,
  socket: race.socket,
});

const mapActionsToProps = ({ setRace }) => ({ setRace });

export default connect(
  mapStateToProps,
  mapActionsToProps,
)(Component);
