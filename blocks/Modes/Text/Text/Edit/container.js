import connect from 'ReduxUtils/connect';

import Component from './component';

const mapStateToProps = ({ text }, { last, typed }) => ({
  initialValues: {
    text: typed + last,
  },
  selectedId: text.selectedId,
});

const mapActionsToProps = ({ processUpdateText }) => ({
  updateText: processUpdateText,
});

export default connect(
  mapStateToProps,
  mapActionsToProps,
)(Component);
