import _ from 'lodash';

import { defaults, defaultsWhichCanBeOverwrittenByLS } from 'constants/defaultState';
import { tempCookie, tempLocalStorage, mergeState } from 'utils';

// cloned so that live state and Constants/defaultState never share a nested object
const initialState = () => _.cloneDeep(defaults.user);

const clearedState = () => _.cloneDeep({
  ...defaults.user,
  ...defaultsWhichCanBeOverwrittenByLS.user,
});

export default ({ patch, reset, get }) => {
  const saveSettings = _.throttle(
    settings => get().fetchJSON('/user', { method: 'PATCH', body: settings }),
    1000,
  );

  const saveStatistic = _.throttle(
    body => get().fetchJSON('/user/statistic', { body }),
    2000,
  );

  return {
    user: initialState(),

    clearUserState: () => reset(clearedState()),

    setUserState: data => patch(user => mergeState(user, data)),

    setHiddenChars: value => patch({ hiddenChars: value }),

    addStatistic: statistic => patch(user => {
      const index = user.statistic.findIndex(({ start }) => start === statistic.start);

      return {
        statistic: index === -1
          ? [...user.statistic, statistic]
          : user.statistic.map((session, i) => (i === index ? statistic : session)),
      };
    }),

    processSetUserSettings: settings => {
      get().setUserState(settings);

      return get().processAction(
        () => tempCookie.assign({ user: settings }),
        () => saveSettings(settings),
      );
    },

    processAddStatistic: () => {
      const { user, main } = get();

      const body = {
        keyboard: user.keyboard,
        mode: user.mode,
        end: Date.now(),
        ...main.sessionStatistic,
      };

      get().addStatistic(body);

      return get().processAction(
        () => tempLocalStorage.path('user.statistic', get().user.statistic),
        () => saveStatistic(body),
      );
    },
  };
};
