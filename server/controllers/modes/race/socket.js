// cookie v2 renamed parse/serialize and ships esm only, so this require needs the
// require(esm) support node has had since 22.12 — see the engines field
const { parseCookie } = require('cookie');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const _ = require('lodash');
const config = require('config');

const Race = require('./Race');
const racesNamespace = require('./namespace');
const englishRacesTexts = require('../../../../constants/languages/english/racesTexts.json');

// only english has race texts so far, and a language without them yields undefined
// here exactly as it did when this came through the bundled Constants/languages
const racesTexts = {
  english: englishRacesTexts,
};

const races = [];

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
              p.setSocket(socket);
            }

            return false;
          }
        });

        fn(raceId);
      })
      .on('get race', (id, fn) => {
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
      .on('quick start', (language, fn) => {
        const activeRace = findActiveRace(socket.participant);

        if (activeRace) {
          fn('Already have active race');
        }
        else {
          // this used to match on status: 'waiting for participants', which the race
          // status machine never produces — so every quick start built its own race
          // and two players could not meet in one
          let race = _.find(races, r => (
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
