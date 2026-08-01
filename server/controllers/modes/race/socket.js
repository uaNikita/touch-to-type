const { Server } = require('socket.io');
// cookie v2 renamed parse/serialize and ships esm only, so this require needs the
// require(esm) support node has had since 22.12 — see the engines field
const { parseCookie } = require('cookie');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const _ = require('lodash');
const config = require('config');

const Race = require('./Race');
const { server } = require('../../../server');
const englishRacesTexts = require('../../../../constants/languages/english/racesTexts.json');

// only english has race texts so far, and a language without them yields undefined
// here exactly as it did when this came through the bundled Constants/languages
const racesTexts = {
  english: englishRacesTexts,
};

const races = [];

const io = new Server(server);
const racesNamespace = io.of('/races');

const findActiveRace = participant => (
  _.find(races, race => (
    _.some(race.racers, ({ id }) => id === participant)
  ))
);

racesNamespace
  .on('connect', socket => {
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

        if (e.name === 'TokenExpiredError') {
          console.log(11);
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
      .on('get active race', fn => {
        let raceId;

        _.each(races, r => {
          const p = _.find(r.racers, { id: socket.participant });

          if (p) {
            raceId = r.id;

            if (p.socket !== socket) {
              console.log('setSocket');

              p.setSocket(socket);
            }

            return false;
          }
        });

        console.log('raceId', raceId);

        fn(raceId);
      })
      .on('get race', (id, fn) => {
        const race = _.find(races, { id });

        if (race) {
          console.log('get race', race.id);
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
      .on('quick start', (language, fn) => {
        const activeRace = findActiveRace(socket.participant);

        if (activeRace) {
          fn('Already have active race');
        }
        else {
          let race = _.find(races, {
            language,
            type: 'quick',
            status: 'waiting for participants',
          });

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
      })
      .on('error', e => {
        console.error(e);
      });
  });
