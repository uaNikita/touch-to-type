import _ from 'lodash';

import { defaults, defaultsWhichCanBeOverwrittenByLS } from 'constants/defaultState';
import type { Session, UserState } from 'constants/defaultState';
import { tempCookie, tempLocalStorage, mergeState } from 'utils';

import type { DeepPartial, Slice, SliceApi, UserActions } from '../types';

// cloned so that live state and constants/defaultState never share a nested object
const initialState = (): UserState => _.cloneDeep(defaults.user);

const clearedState = (): UserState => _.cloneDeep({
  ...defaults.user,
  ...defaultsWhichCanBeOverwrittenByLS.user,
});

export default ({ patch, reset, get }: SliceApi<'user'>): Slice<'user', UserActions> => {
  const saveSettings = _.throttle(
    (settings: DeepPartial<UserState>) => (
      get().fetchJSON('/api/user', { method: 'PATCH', body: settings })
    ),
    1000,
  );

  const saveStatistic = _.throttle(
    (body: Session) => get().fetchJSON('/api/statistic', { body }),
    2000,
  );

  return {
    user: initialState(),

    clearUserState: () => reset(clearedState()),

    setUserState: data => patch(user => mergeState(user, data)),

    setHiddenChars: value => patch({ hiddenChars: value }),

    addStatistic: statistic => patch(user => {
      const sessions = user.statistic ?? [];
      const index = sessions.findIndex(({ start }) => start === statistic.start);

      return {
        statistic: index === -1
          ? [...sessions, statistic]
          : sessions.map((session, i) => (i === index ? statistic : session)),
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

      const body: Session = {
        keyboard: user.keyboard,
        mode: user.mode,
        end: Date.now(),
        ...main.sessionStatistic,
        // the session clock is started by the first keystroke, and nothing reaches here
        // before one has happened
        start: main.sessionStatistic.start!,
      };

      get().addStatistic(body);

      return get().processAction(
        () => tempLocalStorage.path('user.statistic', get().user.statistic),
        () => saveStatistic(body),
      );
    },
  };
};
