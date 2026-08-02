import connect from 'ReduxUtils/connect';

import Component from './component';

const mapStateToProps = ({ main, syllable: { free } }) => ({
  example: free.example,
  options: free.options,
  keys: main.keys,
});

const mapActionsToProps = ({
  processSetUserSettings,
  processSetSyllableSettings,
  generateAndSetLessonForMode,
  setCurrentLessonFromCurrentMode,
}) => ({
  updateOptions: options => {
    processSetSyllableSettings({ free: { options } });

    generateAndSetLessonForMode('free');
  },

  start: () => {
    processSetUserSettings({ mode: 'syllable' });

    processSetSyllableSettings({ mode: 'free' });

    setCurrentLessonFromCurrentMode();
  },
});

export default connect(
  mapStateToProps,
  mapActionsToProps,
)(Component);
