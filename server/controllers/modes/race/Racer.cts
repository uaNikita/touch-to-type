const _ = require('lodash');

import type { Race } from './Race.cts';
import type { RaceSocket, RacerOptions } from './types.cts';

/**
 Posible racer statuses:
 1. active
 2. finished
 */
class Racer {
  // _.defaults fills these, so they are `declare` and nothing is emitted for them.
  // a real field would be defined as undefined ahead of the constructor body, and
  // for `type` that means shadowing the method of the same name further down —
  // which is why the option has always been dropped rather than assigned
  declare id: string;

  declare socket: RaceSocket;

  declare text: string;

  declare race: Race;

  declare transport: string;

  typed: string;

  rest: string;

  start: number;

  end?: number;

  constructor(options: RacerOptions) {
    // Options: id, type, socket, text, race
    _.defaults(this, options);

    this.typed = '';
    this.rest = this.text;
    this.start = Date.now();

    this.setSocket(this.socket);
  }

  setSocket(socket: RaceSocket) {
    this.socket = socket;

    const { race } = this;

    // the room is what Race.move broadcasts to, so a racer coming back on a new
    // socket has to be put in it again
    socket.join(race.id);

    socket
      .on('start', race.waitMinimumRacers.bind(race))
      .on('type', this.type.bind(this));
  }

  type(string: string, callback: (error: string) => void) {
    const { race } = this;

    if (race.status !== 'ongoing') {
      callback('Race is not ongoing');
    }
    else if (!this.rest.length) {
      callback('All typed');
    }
    else {
      const neededString = string.length > this.rest.length
        ? string.slice(0, this.rest.length)
        : string;

      if (this.rest.indexOf(neededString) === 0) {
        const shifted = this.rest.slice(0, string.length);

        this.typed += shifted;

        this.rest = this.rest.slice(string.length);

        if (!this.rest.length) {
          this.end = Date.now();
        }
      }
      else {
        callback('Wrong string');
      }
    }
  }
}

export type { Racer };

module.exports = Racer;
