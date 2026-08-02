import { connect } from 'react-redux';

import Component from './component';

const mapStateToProps = state => ({
  message: state.main.globalMessage,
});

export default connect(
  mapStateToProps,
)(Component);
