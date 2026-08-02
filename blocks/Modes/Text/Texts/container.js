import { connect } from 'react-redux';

import { processSetSettings } from 'ReduxUtils/reducers/user';

import Component from './component';

const mapStateToProps = ({ text: { entities, selectedId } }) => ({
  texts: entities && entities.map(({ id, typed, last }) => ({
    id,
    content: typed + last,
  })),

  selectedId,
});

const mapDispatchToProps = dispatch => ({
  start: () => {
    dispatch(processSetSettings({
      mode: 'text',
    }));
  },
});

export default connect(
  mapStateToProps,
  mapDispatchToProps,
)(Component);
