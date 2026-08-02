import connect from 'ReduxUtils/connect';

import Component from './component';

const mapStateToProps = ({ user }) => ({
  email: user.email,
  name: user.name,
});

export default connect(
  mapStateToProps,
)(Component);
