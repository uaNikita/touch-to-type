const _ = require('lodash');
const Racer = require('./Racer.cts');
const racesNamespace = require('./namespace.cts');
const transports = require('../../../utils/transports.cts');

// the name is already bound to the constructor above, so the instance type comes
// in under a second one
import type { Racer as RacerInstance } from './Racer.cts';
import type {
  MovePayload,
  RaceOptions,
  RaceSocket,
  RaceStatus,
  RacerData,
  RacerView,
} from './types.cts';

/**
 Posible race statuses:
 1. created
 1. waiting at least one more racer
 2. waiting for racers
 3. final countdown
 4. ongoing
 5. endend
 */
class Race {
  // _.defaults fills these four out of the options object, so nothing is emitted
  // for them and the constructor body is what creates them — see Racer
  declare id: string;

  declare type: string;

  declare language: string;

  declare text: string;

  racers: RacerInstance[];

  status: RaceStatus;

  startDate: number;

  counter = 0;

  progress: number[] = [];

  lastActionDateTimeout?: NodeJS.Timeout;

  constructor(options: RaceOptions) {
    _.defaults(this, options);

    this.racers = [];
    this.status = 'created';

    this.startDate = Date.now();

    this.updateLastActionDate();
  }

  updateLastActionDate() {
    clearTimeout(this.lastActionDateTimeout);

    this.lastActionDateTimeout = setTimeout(() => {
      this.end();
    }, 1000 * 60 * 60);
  }

  getRacer({ participant }: { participant: string }) {
    const racer = _.find(this.racers, (p: RacerInstance) => p.id === participant);

    return racer || null;
  }

  getRacerData(racer: RacerInstance) {
    const result: RacerData = {
      status: this.status,
      typed: racer.typed,
      rest: racer.rest,
      users: this.users,
    };

    if (['waiting for racers', 'final countdown'].includes(this.status)) {
      result.counter = this.counter;
    }

    return result;
  }

  move(opt?: MovePayload) {
    this.updateLastActionDate();

    // every racer's socket is in a room named after the race, so a socket that goes
    // away drops out of the broadcast on its own — and the same room is what a redis
    // adapter would need to carry a race across processes
    racesNamespace.to(this.id).emit('move', {
      status: this.status,
      ...opt,
    });
  }

  waitMinimumRacers() {
    // a race past 'created' has already begun counting down, so joining it changes nothing
    if (this.status === 'created') {
      this.status = 'waiting at least one more racer';

      if (this.racers.length < 2) {
        this.move();
      }
      else {
        this.waitRacers();
      }
    }
  }

  waitRacers() {
    if (this.status !== 'waiting at least one more racer') {
      return;
    }

    this.status = 'waiting for racers';

    this.counter = 2;

    const go = () => {
      this.move({ counter: this.counter });

      if (this.counter > 0) {
        this.counter -= 1;

        setTimeout(go, 1000);
      }
      else {
        this.finalCountdown();
      }
    };

    go();
  }

  finalCountdown() {
    if (this.status !== 'waiting for racers') {
      return;
    }

    this.status = 'final countdown';

    this.counter = 3;

    const go = () => {
      if (this.counter > -1) {
        this.move({ counter: this.counter });

        setTimeout(go, 1000);
      }
      else {
        this.start();
      }

      this.counter -= 1;
    };

    go();
  }

  start() {
    if (this.status !== 'final countdown') {
      return;
    }

    this.status = 'start';

    this.move();

    this.status = 'ongoing';
    this.progress = this.usersProgress;

    this.move();

    const go = () => {
      const newProgress = this.usersProgress;

      if (!_.isEqual(this.progress, newProgress)) {
        this.progress = newProgress;

        this.move({
          users: this.users,
        });
      }
      // usersProgress is an array of numbers; destructuring a progress field off one
      // yielded undefined, so the race never finished on its own
      const allDone = newProgress.every((progress: number) => progress === 1);

      if (allDone) {
        this.end();
      }
      else {
        setTimeout(go, 500);
      }
    };

    go();
  }

  end() {
    if (this.status === 'endend') {
      return;
    }

    // if all users finish race we should clear idle timeout
    clearTimeout(this.lastActionDateTimeout);

    this.status = 'endend';

    // todo: save race to database and forget

    this.move();
  }

  addRacer(socket: RaceSocket) {
    const availableTransports = transports.filter((transport: string) => (
      !_.find(this.racers, { transport })
    ));

    const racer = new Racer({
      id: socket.participant,
      type: socket.type,
      socket,
      text: this.text,
      race: this,
      transport: _.sample(availableTransports),
    });

    this.racers.push(racer);

    if (this.status === 'waiting at least one more racer'
      && this.racers.length > 1) {
      this.waitRacers();
    }

    this.move({
      users: this.users,
    });

    return racer;
  }

  getParticipant(id: string) {
    return _.find(this.racers, { id });
  }

  // the two lobby statuses: nobody is counting down yet, so a newcomer can still be
  // added without joining a race that has already begun
  get isOpen() {
    return ['created', 'waiting at least one more racer'].includes(this.status);
  }

  get users(): RacerView[] {
    return this.racers.map(
      (racer: RacerInstance) => {
        const extendedRacer = _.pick(racer, [
          'id',
          'transport',
          'start',
          'end',
        ]);

        extendedRacer.progress = racer.typed.length / this.text.length;

        return extendedRacer;
      },
    );
  }

  get usersProgress() {
    return this.racers.map(({ typed }) => (
      typed.length / this.text.length
    ));
  }
}

export type { Race };

module.exports = Race;
