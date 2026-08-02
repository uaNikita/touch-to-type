import connect from 'ReduxUtils/react';

import Component from './component';

const mapActionsToProps = ({ logOut }) => ({ logOut });

export default connect(
  null,
  mapActionsToProps,
)(Component);
