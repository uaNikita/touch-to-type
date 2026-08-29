import { useState } from 'react';
import _ from 'lodash';

import { keyboards } from 'constants/languages';
import { RACE_ID_LENGTH } from 'constants/race';
import { useRaceActions, useSelector } from 'store/react';

// asking the server for a race, and what to do with either answer. three callers ask for exactly
// the same thing — the mode's page on arrival, its Try again after a refusal, and Race again
// after the flag — because a rematch is not a different request, and a second copy of the
// refusal handling is how two of them would come to disagree about what a refusal looks like
const useQuickStart = () => {
  const { keyboard, socket } = useSelector(({ user, race }) => ({
    keyboard: user.keyboard,
    socket: race.socket,
  }));

  const { setRace } = useRaceActions();

  const [error, setError] = useState<string | null>(null);

  const start = () => {
    const { language } = _.find(keyboards, { name: keyboard })!;

    setError(null);

    socket!.emit('quick start', language, (data: string) => {
      // every refusal comes back down the same callback as the race id would, and an id is the
      // only sixteen-character answer there is. it used to check for one refusal by its wording
      // and navigate to any other one, so a language with no texts in the catalogue put the
      // visitor on /race/No%20texts… — which the race route then answered 404
      if (data.length !== RACE_ID_LENGTH) {
        setError(data);

        return;
      }

      // and that is the whole of entering a race: the mode is one url, so putting the id in the
      // store *is* the navigation. it used to be followed by `navigate('/race/' + id)`
      setRace(data);
    });
  };

  return { start, error };
};

export default useQuickStart;
