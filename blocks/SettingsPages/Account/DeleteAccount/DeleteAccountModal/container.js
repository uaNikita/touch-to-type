import connect from 'ReduxUtils/connect';

import Component from './component';

const mapActionsToProps = ({ logOut, fetchJSON, setGlobalMessage }) => ({
  logOut,
  fetchJSON,
  setGlobalMessage,
});

export default connect(
  null,
  mapActionsToProps,
)(Component);
