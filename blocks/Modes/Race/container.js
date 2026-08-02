import connect from 'ReduxUtils/connect';

import Component from './component';

const mapStateToProps = ({ race }) => ({
  socket: race.socket,
  activeRace: race.active,
});

const mapActionsToProps = ({ fetchJSON, setRace, setSocket }) => ({
  fetchJSON,
  setRace,
  setSocket,
});

export default connect(
  mapStateToProps,
  mapActionsToProps,
)(Component);
