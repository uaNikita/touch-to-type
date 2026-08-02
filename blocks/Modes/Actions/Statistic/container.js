import _ from 'lodash';

import connect from 'ReduxUtils/connect';

import Component from './component';

const mapStateToProps = ({ main: { sessionStatistic } }) => ({
  startTypingTime: sessionStatistic.start,

  // a press records only the side it landed on, so the other key is missing and
  // sumBy comes back NaN rather than zero
  hits: _.sumBy(sessionStatistic.presses, 'hits') || 0,
  typos: _.sumBy(sessionStatistic.presses, 'typos') || 0,
});

export default connect(
  mapStateToProps,
)(Component);
