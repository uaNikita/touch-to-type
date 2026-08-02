import connect from 'ReduxUtils/connect';

import Component from './component';

const mapStateToProps = ({ user }) => ({
  mode: user.mode,
});

export default connect(
  mapStateToProps,
)(Component);
