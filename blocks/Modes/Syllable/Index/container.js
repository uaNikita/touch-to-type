import connect from 'ReduxUtils/react';

import Textarea from './component';

const mapStateToProps = ({ user, syllable }) => ({
  hiddenChars: user.hiddenChars,
  lesson: syllable.lesson,
});

const mapActionsToProps = ({
  setStartTypingTime,
  zeroingStatic,
  typeSyllableMode,
  updateSyllableCharToType,
}) => ({
  setStartTypingTime,
  zeroingStatic,
  typeChar: typeSyllableMode,
  updateCharToType: updateSyllableCharToType,
});

export default connect(
  mapStateToProps,
  mapActionsToProps,
)(Textarea);
