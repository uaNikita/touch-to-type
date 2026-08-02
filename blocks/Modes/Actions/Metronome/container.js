import connect from 'ReduxUtils/react';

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
