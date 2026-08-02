import connect from 'ReduxUtils/connect';

import Component from './component';

const mapStateToProps = ({ user, fetch, race, main }) => ({
  id: user.id,
  anonymousToken: fetch.anonymousToken,
  keyboard: user.keyboard,
  socket: race.socket,
  idCharsToType: main.idCharsToType,
});

const mapActionsToProps = ({ typeChar, setCharToType }) => ({
  typeChar,
  setCharToType,
});

export default connect(
  mapStateToProps,
  mapActionsToProps,
)(Component);
