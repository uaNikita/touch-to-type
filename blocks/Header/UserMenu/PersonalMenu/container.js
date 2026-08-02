import { connect } from 'react-redux';

import Component from './component';

const mapStateToProps = ({ user }) => ({
  email: user.email,
  name: user.name,
});

export default connect(mapStateToProps)(Component);
