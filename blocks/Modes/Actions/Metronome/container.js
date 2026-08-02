import connect from 'ReduxUtils/connect';

import Component from './component';

const mapStateToProps = ({ user }) => ({
  metronome: user.metronome,
});

const mapActionsToProps = ({ processSetUserSettings }) => ({
  setMetronomeOptions: metronome => processSetUserSettings({ metronome }),
});

export default connect(
  mapStateToProps,
  mapActionsToProps,
)(Component);
