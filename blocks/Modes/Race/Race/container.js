import connect from 'ReduxUtils/connect';

import Component from './component';

const mapStateToProps = ({ user, fetch, race }) => ({
  id: user.id,
  anonymousToken: fetch.anonymousToken,
  socket: race.socket,
});

const mapActionsToProps = ({ typeChar, setCharToType }) => ({
  typeChar,
  setCharToType,
});

export default connect(
  mapStateToProps,
  mapActionsToProps,
)(Component);
