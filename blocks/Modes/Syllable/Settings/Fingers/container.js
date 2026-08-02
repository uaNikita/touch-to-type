import connect from 'ReduxUtils/connect';

import { getFingersSet } from 'Utils';

import Component from './component';

const mapStateToProps = ({ main: { keys }, syllable: { fingers } }) => ({
  example: fingers.example,
  options: fingers.options,
  fingersSet: getFingersSet(keys),
  keys,
});

const mapActionsToProps = ({
  processSetUserSettings,
  processSetSyllableSettings,
  generateAndSetLessonForMode,
  setCurrentLessonFromCurrentMode,
}) => ({
  updateOptions: options => {
    processSetSyllableSettings({ fingers: { options } });

    generateAndSetLessonForMode('fingers');
  },

  start: () => {
    processSetUserSettings({ mode: 'syllable' });

    processSetSyllableSettings({ mode: 'fingers' });

    setCurrentLessonFromCurrentMode();
  },
});

export default connect(
  mapStateToProps,
  mapActionsToProps,
)(Component);
