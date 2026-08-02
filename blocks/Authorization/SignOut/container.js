import connect from 'ReduxUtils/connect';

import Component from './component';

const mapActionsToProps = ({ logOut }) => ({ logOut });

export default connect(
  null,
  mapActionsToProps,
)(Component);
