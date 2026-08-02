import { connect } from 'react-redux';

import { setRace } from 'ReduxUtils/reducers/modes/race';

import Component from './component';

const mapStateToProps = state => ({
  keyboard: state.getIn(['user', 'keyboard']),
  socket: state.getIn(['race', 'socket']),
});

const mapDispatchToProps = dispatch => ({
  setRace: (...args) => dispatch(setRace(...args)),
});

export default connect(
  mapStateToProps,
  mapDispatchToProps,
)(Component);
