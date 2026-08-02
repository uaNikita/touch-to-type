import connect from 'ReduxUtils/connect';

import Component from './component';

const mapActionsToProps = ({
  setFetchState,
  setData,
  logOut,
  init,
  fetchJSON,
}) => ({
  setTokens: setFetchState,
  setData,
  logOut,
  init,
  fetchJSON,
});

export default connect(
  null,
  mapActionsToProps,
)(Component);
