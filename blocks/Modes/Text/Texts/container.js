import connect from 'ReduxUtils/connect';

import Component from './component';

const mapStateToProps = ({ text: { entities, selectedId } }) => ({
  texts: entities && entities.map(({ id, typed, last }) => ({
    id,
    content: typed + last,
  })),

  selectedId,
});

const mapActionsToProps = ({ processSetUserSettings }) => ({
  start: () => processSetUserSettings({ mode: 'text' }),
});

export default connect(
  mapStateToProps,
  mapActionsToProps,
)(Component);
