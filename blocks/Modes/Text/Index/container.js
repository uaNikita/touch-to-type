import _ from 'lodash';

import connect from 'ReduxUtils/connect';

import Component from './component';

const mapStateToProps = ({ text: { entities, selectedId }, user }) => ({
  text: entities && _.isNumber(selectedId)
    ? _.find(entities, { id: selectedId })
    : undefined,

  hiddenChars: user.hiddenChars,
});

const mapActionsToProps = ({
  setStartTypingTime,
  zeroingStatic,
  typeTextMode,
  updateTextCharToType,
}) => ({
  setStartTypingTime,
  zeroingStatic,
  typeChar: typeTextMode,
  updateCharToType: updateTextCharToType,
});

export default connect(
  mapStateToProps,
  mapActionsToProps,
)(Component);
