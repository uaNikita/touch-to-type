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
  add, findAbandonedByParticipant, findById, findByParticipant, findFinishedByParticipant, findOpen,
  remove,
} from './store.mts';

import type { RaceResult } from '../../../queries/race.mts';
import type { RaceSocket, RacerData } from './types.mts';

// the flag is not held up by a write, so this is not awaited and a failure only gets logged —
// the race is over either way, and every racer already has the result on their screen
const keepResults = (results: RaceResult[]) => {
  saveRaceResults(results)
    .catch(error => log.error('race results not saved', errorFields(error)));
};

// a race takes its text from the catalogue, the same rows /practice draws on: the check
// constraint keeps a text between 100 and 200 characters, every language has rows, and a race
// and a practice run are comparable pieces of work rather than two different sizes of thing
racesNamespace
  .on('connect', async baseSocket => {
    // the handshake below hangs the participant id and the kind of visitor it belongs
    // to onto the socket, which is what RaceSocket names — socket.io has no channel
    // of its own for either
    const socket = baseSocket as RaceSocket;

    // the session is looked up rather than a signature verified: this used to decode a
    // tt_access jwt with the shared secret and tell an expired one apart by its error name.
    // a session either exists or it does not, so there is one failure to report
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

      // not a credential, just a handle for someone watching without an account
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
      // which race this browser is on — one still being typed, or one that has just reached the
      // flag. both are named here because a finished race is still the race the mode is showing
      // until **Race again** replaces it, and it is the only way back to a result: reload the
      // page and the id in the store is gone, so without this the mode saw a visitor with no
      // race and asked for a new one over the top of what they were reading
      .on('get active race', (ack?: (raceId: string | null, stopped?: boolean) => void) => {
        const fn = ackOf(ack);
        const race = findByParticipant(socket.participant);

        if (race) {
          const racer = race.getRacer(socket);

          // the same visitor on a new socket: a reload, or a reconnect. the racer is still on
          // the track, so it is the socket under them that is replaced rather than the racer
          if (racer && racer.socket !== socket) {
            racer.setSocket(socket);
          }

          fn(race.id);

          return;
        }

        // a finished race is deliberately *not* put back under a new socket: `setSocket` joins
        // the broadcast room and binds `type` and a `disconnect` that drops a racer, and a race
        // that is over has no use for any of the three — it is read once, by id, through
        // `get race`.
        //
        // null rather than no argument at all: the client tells "no race" from "not asked yet"
        // by this value, and an ack called with nothing hands it `undefined`, which is the
        // second of those — so the whole section sat on its loader for ever
        const finished = findFinishedByParticipant(socket.participant);

        // and beside a null, whether the race they left stopped without them: they are about to
        // be put in a new one, and the page says why it is not the one they were typing
        const abandoned = !finished && findAbandonedByParticipant(socket.participant);

        fn(finished?.id ?? null, Boolean(abandoned));
      })
      // reading the race the visitor is already in, and nothing else. it used to `addRacer`
      // anybody it did not recognise, which the legitimate path never reached — `quick start`
      // has already added them by the time the id comes back — so the only thing that branch
      // ever did was let a shared url put a stranger into a race, at any status: three quarters
      // through it, or after the flag. putting somebody in a race is `quick start`'s job alone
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
      // the language is `RACE_LANGUAGE` and the client does not say which it is — see the
      // constant for why one room beats two
      .on('quick start', async (ack?: (data: string) => void) => {
        const fn = ackOf(ack);

        // the answer is a race id or one of these, and the type only checks the second
        const refuse: (refusal: RaceRefusal) => void = fn;

        // the handshake may be hours old, and the account signed out since — in another tab, or
        // from another device. racing on would file the results under it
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
            text = await pickText({ language: RACE_LANGUAGE });
          }
          catch (error) {
            log.error('no text for a race', errorFields(error));

            refuse('unavailable');

            return;
          }

          // a race with no text is one nobody can finish — the callback already carries the
          // other refusals
          if (!text) {
            refuse('noTexts');

            return;
          }

          // the same visitor's second press — another tab, a double click — got past the check
          // above while the first was waiting on the text, and would race against themselves
          if (findByParticipant(socket.participant)) {
            refuse('alreadyRacing');

            return;
          }

          // and again on this side of the await: two visitors pressing Start at the same
          // moment both find nothing above, and without this they end up in a room each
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

        // gone while this was waiting on postgres, and its `disconnect` with it: the lane would
        // never be dropped
        if (!socket.connected) {
          return;
        }

        race.addRacer(socket);

        fn(race.id);
      });
  });
