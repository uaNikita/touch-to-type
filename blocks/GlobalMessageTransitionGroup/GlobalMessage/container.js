import connect from 'ReduxUtils/react';

import Component from './component';

const mapStateToProps = ({ main }) => ({
  message: main.globalMessage,
});

const mapActionsToProps = ({ setGlobalMessage }) => ({
  close: () => setGlobalMessage(false),
});

export default connect(
  mapStateToProps,
  mapActionsToProps,
)(Component);
