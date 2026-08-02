import connect from 'ReduxUtils/connect';

import Component from './component';

const mapStateToProps = ({ user }) => ({
  email: user.email,
});

export default connect(
  mapStateToProps,
)(Component);
