import crypto from 'node:crypto';

import { parseCookie } from 'cookie';

import { ANONYMOUS_ID } from '../../../../constants/cookies.ts';
import { RACE_ID_BYTES, RACE_LANGUAGE } from '../../../../constants/race.ts';
import type { RaceRefusal } from '../../../../constants/race.ts';
import { saveRaceResults } from '../../../queries/race.mts';
import { pickText } from '../../../queries/texts.mts';
import log, { errorFields } from '../../../utils/log.mts';
import { getSessionUser } from '../../api/authenticate.mts';
import ackOf from './ack.mts';
import Race from './Race.mts';
import racesNamespace from './namespace.mts';
import {
  add, findById, findByParticipant, findFinishedByParticipant, findOpen, remove,
} from './store.mts';

import type { RaceResult } from '../../../queries/race.mts';
import type { RaceSocket, RacerData } from './types.mts';

// not awaited: the flag is not held up by a write, and every racer already has the result on screen
const keepResults = (results: RaceResult[]) => {
  saveRaceResults(results)
    .catch(error => log.error('race results not saved', errorFields(error)));
};

racesNamespace
  .on('connect', async baseSocket => {
    // the handshake below hangs the participant id and the kind of visitor onto the socket, which
    // is what RaceSocket names: socket.io has no channel of its own for either
    const socket = baseSocket as RaceSocket;

    let authUser;

    try {
      authUser = await getSessionUser(socket.request.headers);
    }
    catch (error) {
      // unsaid, the browser waits for a 'registered' that is never coming
      log.error('race handshake failed', errorFields(error));

      const refusal: RaceRefusal = 'unavailable';

      socket.emit('error', refusal);

      socket.disconnect(true);

      return;
    }

    if (authUser) {
      socket.participant = authUser.id;
      socket.type = 'user';

      socket.emit('registered');
    }
    else {
      const anonymousToken = parseCookie(socket.request.headers.cookie || '')[ANONYMOUS_ID];

      // not a credential, just a handle for someone without an account
      if (!anonymousToken) {
        socket.emit('error', 'Session expired');

        socket.disconnect(true);

        return;
      }

      socket.participant = anonymousToken;

      socket.type = 'anonymous';

      socket.emit('registered');
    }

    socket
      // which race this browser is on: one still being typed, or one that has just reached the
      // flag. a reload loses the id the store held, and without the second it would ask for a new
      // race over the top of the result being read
      .on('get active race', (ack?: (raceId: string | null) => void) => {
        const fn = ackOf(ack);
        const race = findByParticipant(socket.participant);

        if (race) {
          const racer = race.getRacer(socket);

          // the same visitor on a new socket, after a reload or a reconnect. the racer is still on
          // the track, so it is the socket under them that is replaced
          if (racer && racer.socket !== socket) {
            racer.setSocket(socket);
          }

          fn(race.id);

          return;
        }

        // a finished race is deliberately *not* put back under a new socket: it is read once,
        // through `get race`, and has no use for the room or the handlers `setSocket` binds.
        //
        // null rather than no argument at all: the client reads `undefined` as "not asked yet", and
        // would sit on its loader for ever
        fn(findFinishedByParticipant(socket.participant)?.id ?? null);
      })
      // reads the race the visitor is already in, and nothing else: adding whoever asks would let a
      // shared id put a stranger into a race at any status. that is `quick start`'s job alone
      .on('get race', (id: string, ack?: (data: RacerData | RaceRefusal) => void) => {
        const fn = ackOf(ack);
        const race = findById(id);
        const racer = race?.getRacer(socket);

        if (!race || !racer) {
          fn('gone');

          return;
        }

        fn(race.getRacerData(racer));
      })
      // the client does not choose the language: `RACE_LANGUAGE` says why one room beats two
      .on('quick start', async (ack?: (data: string) => void) => {
        const fn = ackOf(ack);

        // the answer is a race id or one of these, and the type only checks the second
        const refuse: (refusal: RaceRefusal) => void = fn;

        // the handshake may be hours old, and the account signed out since, in another tab or from
        // another device. racing on would file the results under it
        try {
          if (socket.type === 'user' && !await getSessionUser(socket.request.headers)) {
            refuse('signedOut');

            return;
          }
        }
        catch (error) {
          log.error('race session check failed', errorFields(error));

          refuse('unavailable');

          return;
        }

        if (findByParticipant(socket.participant)) {
          refuse('alreadyRacing');

          return;
        }

        // match on what `findOpen` checks, never on a status string written here: one the
        // machine never produces makes every quick start build its own race
        let race = findOpen('quick', RACE_LANGUAGE);

        if (!race) {
          let text;

          try {
            // the same rows /practice draws on, so a race and a practice run are comparable
            text = await pickText({ language: RACE_LANGUAGE });
          }
          catch (error) {
            log.error('no text for a race', errorFields(error));

            refuse('unavailable');

            return;
          }

          // a race with no text is one nobody can finish
          if (!text) {
            refuse('noTexts');

            return;
          }

          // a second press from the same visitor, another tab or a double click, got past the check
          // above while the first was waiting on the text, and would race against themselves
          if (findByParticipant(socket.participant)) {
            refuse('alreadyRacing');

            return;
          }

          // again on this side of the await: two visitors arriving at the same moment both find
          // nothing above, and would end up in a room each
          race = findOpen('quick', RACE_LANGUAGE);

          if (!race) {
            race = new Race({
              id: crypto.randomBytes(RACE_ID_BYTES)
                .toString('hex'),
              type: 'quick',
              language: RACE_LANGUAGE,
              text: text.content,
              textId: text.id,
              onEnd: remove,
              onResults: keepResults,
            });

            add(race);
          }
        }

        // gone while this was waiting on postgres, and its `disconnect` with it, so the lane would
        // never be dropped
        if (!socket.connected) {
          return;
        }

        race.addRacer(socket);

        fn(race.id);
      });
  });
