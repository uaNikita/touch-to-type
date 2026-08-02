import { connect } from 'react-redux';
import {
  typeChar,
  setCharToType,
} from 'ReduxUtils/reducers/main';

import Component from './component';

const mapStateToProps = state => ({
  id: state.user.id,
  anonymousToken: state.fetch.anonymousToken,
  keyboard: state.user.keyboard,
  socket: state.race.socket,
  idCharsToType: state.main.idCharsToType,
});

const mapDispatchToProps = dispatch => ({
  typeChar: (...args) => dispatch(typeChar(...args)),
  setCharToType: (...args) => dispatch(setCharToType(...args)),
});

export default connect(
  mapStateToProps,
  mapDispatchToProps,
)(Component);
