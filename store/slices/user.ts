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

  // no throttle in front of the statistic save any more, and its absence is the point. the
  // client used to post the run it was in over and over as it went — every keystroke past the
  // tenth second — and 2000ms of throttling was what kept that from being a request per
  // character. a session is written once, when the run that produced it ends, and a throttle
  // there would *drop* the second of two runs finishing close together rather than smooth it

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

    // called by whichever mode has just finished a run, and it says which mode it is rather
    // than leaving that to `user.mode` — only the Start buttons write that, so a visitor who
    // navigated to another mode would have their session filed under the previous one.
    //
    // `lastAt` is dropped on the way out: it exists to turn keystrokes into per-character times
    // and means nothing to anyone reading the session back
    processAddStatistic: ({ mode, textId }) => {
      const { user, main } = get();
      const { start, presses, confusions } = main.sessionStatistic;

      // the clock is started by the first keystroke, so no keystroke means no run to save.
      // Game reaches here from a timer — a word falling off the edge ends the round — and that
      // can happen before anything has been typed
      if (start === undefined) {
        return Promise.resolve();
      }

      const body: Session = {
        keyboard: user.keyboard,
        mode,
        textId,
        start,
        end: Date.now(),
        presses,
        confusions,
      };

      get().addStatistic(body);

      return get().processAction(
        () => tempLocalStorage.path('user.statistic', get().user.statistic),
        () => get().fetchJSON('/api/statistic', { body }),
      );
    },
  };
};
