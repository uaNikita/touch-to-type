import connect from 'ReduxUtils/connect';

import Component from './component';

const mapActionsToProps = ({ setUserState, setTextState }) => ({
  setUserState,
  setTextState,
});

export default connect(
  null,
  mapActionsToProps,
)(Component);
