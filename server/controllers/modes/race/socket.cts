// cookie v2 renamed parse/serialize and ships esm only, so this require needs the
// require(esm) support node has had since 22.12 — see the engines field
const { parseCookie } = require('cookie');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const _ = require('lodash');
const config = require('config');

// require() carries no types of its own, and a race is only ever built here
const Race: new (options: RaceOptions) => RaceInstance = require('./Race.cts');
const racesNamespace = require('./namespace.cts');
const englishRacesTexts = require('../../../../constants/languages/english/racesTexts.json');

// the name is already bound to the constructor above, so the instance type comes in
// under a second one
import type { Race as RaceInstance } from './Race.cts';
import type { Racer } from './Racer.cts';
import type { RaceOptions, RaceSocket, RacerData } from './types.cts';

// only english has race texts so far, and a language without them yields undefined
// here exactly as it did when this came through the bundled constants/languages
const racesTexts: Record<string, string[]> = {
  english: englishRacesTexts,
};

const races: RaceInstance[] = [];

const findActiveRace = (participant: string) => (
  _.find(races, (race: RaceInstance) => (
    _.some(race.racers, ({ id }: Racer) => id === participant)
  ))
);

racesNamespace
  .on('connect', (socket: RaceSocket) => {
    const {
      tt_access: accessToken,
      tt_anonymous: anonymousToken,
    } = parseCookie(socket.request.headers.cookie || '');

    if (accessToken) {
      try {
        const parsedToken = jwt.verify(accessToken, config.get('secretKey'));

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

        _.each(races, (r: RaceInstance) => {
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
        }
        else {
          // this used to match on status: 'waiting for participants', which the race
          // status machine never produces — so every quick start built its own race
          // and two players could not meet in one
          let race: RaceInstance | undefined = _.find(races, (r: RaceInstance) => (
            r.type === 'quick' && r.language === language && r.isOpen
          ));

          if (!race) {
            const texts = racesTexts[language];

            const id = crypto.randomBytes(8)
              .toString('hex');

            race = new Race({
              id,
              type: 'quick',
              language,
              text: _.sample(texts),
            });

            races.push(race);
          }

          race.addRacer(socket);

          fn(race.id);
        }
      });
  });
