import connect from 'ReduxUtils/react';

import Component from './component';

const mapActionsToProps = ({ setUserState, setTextState }) => ({
  setUserState,
  setTextState,
});

export default connect(
  null,
  mapActionsToProps,
)(Component);
