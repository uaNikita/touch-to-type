import _ from 'lodash';

import connect from 'ReduxUtils/connect';

import Component from './component';

const mapStateToProps = ({ text: { entities } }, { textId }) => ({
  // null until the texts arrive, which the component has to tell apart from a text
  // that is simply not there — the first shows a loader, the second a 404
  loaded: Boolean(entities),

  text: _.find(entities, { id: parseInt(textId, 10) }),
});

export default connect(
  mapStateToProps,
)(Component);
