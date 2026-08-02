import { connect } from 'react-redux';
import { processSetSettings as processSetUserSettings } from 'ReduxUtils/reducers/user';
import {
  processSetSettings as processSetSyllableSettings,
  generateAndSetLessonForMode,
  setCurrentLessonFromCurrentMode,
} from 'ReduxUtils/reducers/modes/syllable';

import Component from './component';

const mapStateToProps = ({ main, syllable: { free } }) => ({
  example: free.example,
  options: free.options,
  keys: main.keys,
});

const mapDispatchToProps = dispatch => ({
  updateOptions: options => {
    dispatch(processSetSyllableSettings({
      free: {
        options,
      },
    }));

    dispatch(generateAndSetLessonForMode('free'));
  },
  start: () => {
    dispatch(processSetUserSettings({
      mode: 'syllable',
    }));

    dispatch(processSetSyllableSettings({
      mode: 'free',
    }));

    dispatch(setCurrentLessonFromCurrentMode());
  },
});

export default connect(
  mapStateToProps,
  mapDispatchToProps,
)(Component);
