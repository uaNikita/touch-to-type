import crypto from 'node:crypto';

import { parseCookie } from 'cookie';
import jwt from 'jsonwebtoken';
import _ from 'lodash';

import getConfig from '../../../config.mts';
import englishRacesTexts from '../../../../constants/languages/english/racesTexts.json' with { type: 'json' };
import Race from './Race.mts';
import racesNamespace from './namespace.mts';

import type { TokenPayload } from '../../../types.mts';
import type { RaceSocket, RacerData } from './types.mts';

// only english has race texts so far, and a language without them yields undefined
// here exactly as it did when this came through the bundled constants/languages
const racesTexts: Record<string, string[]> = {
  english: englishRacesTexts,
};

const races: Race[] = [];

const findActiveRace = (participant: string) => (
  _.find(races, race => (
    _.some(race.racers, ({ id }) => id === participant)
  ))
);

racesNamespace
  .on('connect', baseSocket => {
    // the handshake below hangs the participant id and the kind of visitor it belongs
    // to onto the socket, which is what RaceSocket names — socket.io has no channel
    // of its own for either
    const socket = baseSocket as RaceSocket;

    const {
      tt_access: accessToken,
      tt_anonymous: anonymousToken,
    } = parseCookie(socket.request.headers.cookie || '');

    if (accessToken) {
      try {
        const parsedToken = jwt.verify(accessToken, getConfig('secretKey')) as TokenPayload;

        socket.participant = parsedToken.id;
        socket.type = 'user';

        socket.emit('registered');
      }
      catch (e) {
        let error = 'Forbidden';

        if ((e as Error).name === 'TokenExpiredError') {
          error = 'Token expired';
        }

        socket.emit('error', error);

        socket.disconnect(true);

        return;
      }
    }
    else if (anonymousToken) {
      socket.participant = anonymousToken;

      socket.type = 'anonymous';

      socket.emit('registered');
    }
    else {
      socket.disconnect(true);
    }

    socket
      .on('get active race', (fn: (raceId?: string) => void) => {
        let raceId: string | undefined;

        _.each(races, r => {
          const p = _.find(r.racers, { id: socket.participant });

          if (p) {
            raceId = r.id;

            if (p.socket !== socket) {
              p.setSocket(socket);
            }

            return false;
          }
        });

        fn(raceId);
      })
      .on('get race', (id: string, fn: (data: RacerData | string) => void) => {
        const race = _.find(races, { id });

        if (race) {
          let racer = race.getRacer(socket);

          if (!racer) {
            racer = race.addRacer(socket);
          }

          fn(race.getRacerData(racer));
        }
        else {
          fn('Race is not exist');
        }
      })
      .on('quick start', (language: string, fn: (data: string) => void) => {
        const activeRace = findActiveRace(socket.participant);

        if (activeRace) {
          fn('Already have active race');

          return;
        }

        // this used to match on status: 'waiting for participants', which the race
        // status machine never produces — so every quick start built its own race
        // and two players could not meet in one
        let race = _.find(races, r => (
          r.type === 'quick' && r.language === language && r.isOpen
        ));

        if (!race) {
          const text = _.sample(racesTexts[language]);

          // only english has a corpus, and a race with no text is one nobody can
          // finish — the callback already carries the other refusals
          if (!text) {
            fn('No races in this language yet');

            return;
          }

          const id = crypto.randomBytes(8)
            .toString('hex');

          race = new Race({
            id,
            type: 'quick',
            language,
            text,
          });

          races.push(race);
        }

        race.addRacer(socket);

        fn(race.id);
      });
  });
