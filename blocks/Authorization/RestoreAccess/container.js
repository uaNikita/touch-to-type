import connect from 'ReduxUtils/connect';

import Component from './component';

const mapActionsToProps = ({ fetchJSON }) => ({ fetchJSON });

export default connect(
  null,
  mapActionsToProps,
)(Component);
