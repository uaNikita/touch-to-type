import { connect } from 'react-redux';
import { processSetSettings as processSetUserSettings } from 'ReduxUtils/reducers/user';
import {
  processSetSettings as processSetSyllableSettings,
  generateAndSetLessonForMode,
  setCurrentLessonFromCurrentMode,
} from 'ReduxUtils/reducers/modes/syllable';

import { getFingersSet } from 'Utils';

import Component from './component';

const mapStateToProps = ({ main: { keys }, syllable: { fingers } }) => ({
  example: fingers.example,
  options: fingers.options,
  fingersSet: getFingersSet(keys),
  keys,
});

const mapDispatchToProps = dispatch => ({
  updateOptions: options => {
    dispatch(processSetSyllableSettings({
      fingers: {
        options,
      },
    }));

    dispatch(generateAndSetLessonForMode('fingers'));
  },
  start: () => {
    dispatch(processSetUserSettings({
      mode: 'syllable',
    }));

    dispatch(processSetSyllableSettings({
      mode: 'fingers',
    }));

    dispatch(setCurrentLessonFromCurrentMode());
  },
});

export default connect(
  mapStateToProps,
  mapDispatchToProps,
)(Component);
