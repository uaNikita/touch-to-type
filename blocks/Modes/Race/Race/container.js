import connect from 'ReduxUtils/react';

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
