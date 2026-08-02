import connect from 'ReduxUtils/connect';

import Component from './component';

const mapStateToProps = ({ fetch }) => ({
  refreshToken: fetch.refreshToken,
});

export default connect(
  mapStateToProps,
)(Component);
