import connect from 'ReduxUtils/connect';

import Component from './component';

const mapStateToProps = ({ main }) => ({
  message: main.globalMessage,
});

export default connect(
  mapStateToProps,
)(Component);
