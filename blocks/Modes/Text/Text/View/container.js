import connect from 'ReduxUtils/connect';

import Component from './component';

const mapActionsToProps = ({
  processSelectText,
  processSetUserSettings,
  processRefreshText,
  processRemoveText,
}, { id }) => ({
  start: () => {
    processSelectText(id);

    processSetUserSettings({ mode: 'text' });
  },

  refresh: () => processRefreshText(id),
  del: () => processRemoveText(id),
});

export default connect(
  null,
  mapActionsToProps,
)(Component);
