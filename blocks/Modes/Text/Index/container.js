import { connect } from 'react-redux';
import _ from 'lodash';
import {
  setStartTypingTime,
  zeroingStatic,
} from 'ReduxUtils/reducers/main';
import { updateCharToType, typeTextMode } from 'ReduxUtils/reducers/modes/text';

import Component from './component';

const mapStateToProps = ({ text: { entities, selectedId }, user }) => ({
  text: entities && _.isNumber(selectedId)
    ? _.find(entities, { id: selectedId })
    : undefined,

  hiddenChars: user.hiddenChars,
});

const mapDispatchToProps = dispatch => ({
  setStartTypingTime: (...args) => dispatch(setStartTypingTime(...args)),
  zeroingStatic: (...args) => dispatch(zeroingStatic(...args)),
  typeChar: (...args) => dispatch(typeTextMode(...args)),
  updateCharToType: (...args) => dispatch(updateCharToType(...args)),
});

export default connect(
  mapStateToProps,
  mapDispatchToProps,
)(Component);
