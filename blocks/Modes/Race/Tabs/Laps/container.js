import { connect } from 'react-redux';

import { processSetSettings } from 'ReduxUtils/reducers/user';

import Component from './component';

const mapDispatchToProps = dispatch => ({
  start: () => {
    dispatch(processSetSettings({
      mode: 'game',
    }));
  },
});

export default connect(
  null,
  mapDispatchToProps,
)(Component);
