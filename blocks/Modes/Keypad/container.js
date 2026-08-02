import connect from 'ReduxUtils/connect';

import KeyPad from './component';

const mapStateToProps = ({ main }) => ({
  keys: main.keys,
  pressedKeys: main.pressedKeys,
  pressedWrongKeys: main.pressedWrongKeys,
  idCharsToType: main.idCharsToType,
});

export default connect(
  mapStateToProps,
)(KeyPad);
