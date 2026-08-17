import { useState } from 'react';
import { useNavigate } from 'react-router';
import _ from 'lodash';

import { keyboards } from 'constants/languages';
import { RACE_ID_LENGTH } from 'constants/race';
import { useActions, useSelector } from 'store/react';

const base = '/race';

// asking the server for a race, and what to do with either answer. two callers ask for exactly
// the same thing — the mode's own page, and the button after the flag — because a rematch is not
// a different request, and one of them holding a second copy of the refusal handling is how the
// two would come to disagree about what a refusal looks like
const useQuickStart = () => {
  const { keyboard, socket } = useSelector(({ user, race }) => ({
    keyboard: user.keyboard,
    socket: race.socket,
  }));

  const { setRace } = useActions();

  const navigate = useNavigate();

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

      setRace(data);

      // the id is a segment of its own now — it used to share one with a `race-` prefix,
      // which a route param is not allowed to do
      navigate(`${base}/${data}`);
    });
  };

  return { start, error };
};

export default useQuickStart;
