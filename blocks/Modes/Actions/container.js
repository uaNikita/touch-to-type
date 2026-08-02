import connect from 'ReduxUtils/react';

import Component from './component';

const mapStateToProps = ({ user }) => ({
  hiddenChars: user.hiddenChars,
});

const mapActionsToProps = ({ setHiddenChars }) => ({ setHiddenChars });

export default connect(
  mapStateToProps,
  mapActionsToProps,
)(Component);
