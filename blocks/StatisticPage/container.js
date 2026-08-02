import connect from 'ReduxUtils/connect';

import Component from './component';

const mapStateToProps = ({ user }) => ({
  statistic: user.statistic,
});

export default connect(
  mapStateToProps,
)(Component);
