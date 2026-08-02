import connect from 'ReduxUtils/connect';

import Component from './component';

const mapActionsToProps = ({ processSetUserSettings }) => ({
  start: () => processSetUserSettings({ mode: 'game' }),
});

export default connect(
  null,
  mapActionsToProps,
)(Component);
