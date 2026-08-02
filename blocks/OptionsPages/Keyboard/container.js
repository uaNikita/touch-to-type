import connect from 'ReduxUtils/connect';

import Keyboard from './component';

const mapStateToProps = ({ main, user }) => ({
  keys: main.keys,
  initialValues: {
    keyboard: user.keyboard,
  },
});

const mapActionsToProps = ({
  processSetUserSettings,
  getKeysFromKeyboard,
  initLessons,
}) => ({
  setKeyboard: keyboard => {
    processSetUserSettings({ keyboard });

    getKeysFromKeyboard();

    initLessons();
  },
});

export default connect(
  mapStateToProps,
  mapActionsToProps,
)(Keyboard);
