import { useState } from 'react';

import { RACE_ID_LENGTH } from 'constants/race';
import { useRaceActions, useSelector } from 'store/react';

// asking the server for a race, and what to do with either answer. three callers ask for exactly
// the same thing — the mode's page on arrival, its Try again after a refusal, and Race again
// after the flag — because a rematch is not a different request, and a second copy of the
// refusal handling is how two of them would come to disagree about what a refusal looks like
const useQuickStart = () => {
  const socket = useSelector(({ race }) => race.socket);

  const { setRace } = useRaceActions();

  const [error, setError] = useState<string | null>(null);

  // nothing goes up with the ask any more. the language used to, read off the visitor's own
  // keyboard, and it is the mode's decision now — see `RACE_LANGUAGE`
  const start = () => {
    setError(null);

    socket!.emit('quick start', (data: string) => {
      // every refusal comes back down the same callback as the race id would, and an id is the
      // only sixteen-character answer there is. it used to check for one refusal by its wording
      // and navigate to any other one, so an empty catalogue put the visitor on
      // /race/No%20texts… — which the race route then answered 404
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
