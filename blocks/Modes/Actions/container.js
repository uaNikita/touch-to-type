import connect from 'ReduxUtils/connect';

import Component from './component';

const mapStateToProps = ({ user }) => ({
  hiddenChars: user.hiddenChars,
});

const mapActionsToProps = ({ setHiddenChars }) => ({ setHiddenChars });

export default connect(
  mapStateToProps,
  mapActionsToProps,
)(Component);
