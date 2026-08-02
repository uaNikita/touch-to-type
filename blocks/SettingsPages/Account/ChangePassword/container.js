import connect from 'ReduxUtils/connect';

import Component from './component';

const mapActionsToProps = ({ fetchJSON, setGlobalMessage }) => ({
  fetchJSON,
  setGlobalMessage,
});

export default connect(
  null,
  mapActionsToProps,
)(Component);
