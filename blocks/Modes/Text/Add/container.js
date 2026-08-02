import connect from 'ReduxUtils/connect';

import Component from './component';

const mapActionsToProps = ({ processAddText }) => ({ processAddText });

export default connect(
  null,
  mapActionsToProps,
)(Component);
