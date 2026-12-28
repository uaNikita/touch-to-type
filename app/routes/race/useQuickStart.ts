import { useState } from 'react';

import { RACE_ID_LENGTH } from 'constants/race';
import { useAppActions, useRaceActions, useSelector } from 'store/react';

// asking the server for a race, and what to do with either answer. one hook for the page on
// arrival, its Try again after a refusal, and Race again after the flag, so that no two of them
// come to disagree about what a refusal looks like
const useQuickStart = () => {
  const socket = useSelector(({ race }) => race.socket);

  const { setRace, clearState } = useRaceActions();
  const { getData } = useAppActions();

  const [error, setError] = useState<string | null>(null);

  // nothing goes up with the ask: the language is the mode's decision — see `RACE_LANGUAGE`
  const start = () => {
    setError(null);

    socket!.emit('quick start', (data: string) => {
      // the account was signed out while this page stood open. asking for it is what clears it off
      // the page, and a new connection is a new handshake: the visitor races on without it
      if (data === 'signedOut') {
        getData().then(() => {
          clearState();

          socket!.disconnect().connect();
        }, () => setError(data));

        return;
      }

      // a refusal comes back down the same callback as the race id would, and an id is
      // the only sixteen-character answer there is, so a refusal is told by its length
      // rather than by its wording
      if (data.length !== RACE_ID_LENGTH) {
        setError(data);

        return;
      }

      // the mode is one url, so putting the id in the store *is* the navigation
      setRace(data);
    });
  };

  return { start, error };
};

export default useQuickStart;
