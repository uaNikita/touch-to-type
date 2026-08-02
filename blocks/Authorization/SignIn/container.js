import connect from 'ReduxUtils/connect';

import Component from './component';

const mapActionsToProps = ({
  fetchJSON,
  setFetchState,
  init,
  setData,
  clearAppData,
}) => ({
  fetchJSON,
  setTokens: setFetchState,
  init,
  setData,
  clearAppData,
});

export default connect(
  null,
  mapActionsToProps,
)(Component);
