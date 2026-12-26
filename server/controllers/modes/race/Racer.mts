import crypto from 'node:crypto';

import * as _ from 'lodash-es';

import ackOf from './ack.mts';

import type { Adjective, RaceRefusal } from '../../../../constants/race.ts';
import type Race from './Race.mts';
import type { RaceSocket, RacerOptions } from './types.mts';

class Racer {
  // _.defaults fills these, so they are `declare` and nothing is emitted for them: a real field
  // declaration would be defined as undefined ahead of the constructor body, and `_.defaults`
  // only fills what is undefined — so the option would be dropped and the field stay empty.
  //
  // that is also the trap the option below is named around. `_.defaults` walks the prototype
  // too, so an option called `type` finds the `type()` method further down, is not undefined,
  // and is dropped — silently, and for as long as nothing read it, harmlessly
  declare participant: string;

  declare participantType: RacerOptions['participantType'];

  declare socket: RaceSocket;

  declare text: string;

  declare race: Race;

  declare animal: string;

  declare adjective: Adjective;

  // what the rest of the field is told this racer is. `participant` — the account id or the
  // anonymous cookie token — stays on this side of the wire: see RacerView in types.mts
  id: string;

  typed: string;

  rest: string;

  start: number;

  // set when the last character lands, and the only thing that tells a finished racer
  // from one still typing
  end?: number;

  // when their socket went away mid-race, and nothing while they are on one. they keep their
  // lane, and the field waits for them a little while — see RETURN_GRACE in Race.mts
  droppedAt?: number;

  // how many keystrokes they got wrong. it is told to us rather than seen: a typo is filtered
  // out in the browser before anything is emitted, so what arrives here is by construction
  // only the characters that were right. see RacerView.errors for what the number is good for
  typos: number;

  // takes this racer's listeners off each socket they have been on — see `detach`
  detachers: (() => void)[];

  constructor(options: RacerOptions) {
    _.defaults(this, options);

    this.id = crypto.randomBytes(6)
      .toString('hex');

    this.typed = '';
    this.rest = this.text;
    this.start = Date.now();
    this.typos = 0;
    this.detachers = [];

    this.setSocket(this.socket);
  }

  get dropped() {
    return this.droppedAt !== undefined;
  }

  setSocket(socket: RaceSocket) {
    this.socket = socket;
    this.droppedAt = undefined;

    const { race } = this;

    // the room is what Race.move broadcasts to, so a racer coming back on a new
    // socket has to be put in it again
    socket.join(race.id);

    // there is no 'start': joining a race is the whole of asking for one. `addRacer` opens the
    // lobby and it counts itself down from there
    const onType = this.type.bind(this);

    const onDisconnect = () => {
      // a racer who came back on a new socket is not the one this listener belongs to —
      // the old socket disconnecting is what reconnecting looks like from here
      if (this.socket === socket) {
        race.dropRacer(this);
      }
    };

    socket.on('type', onType).on('disconnect', onDisconnect);

    this.detachers.push(() => socket.off('type', onType).off('disconnect', onDisconnect));
  }

  // a finished race stops listening. the socket outlives it and carries the rematch, whose first
  // characters this racer would otherwise refuse as `notRunning` before the new one is asked —
  // and a chunk still on its way as the flag fell would put a refusal over the result
  detach() {
    this.detachers.forEach(detach => detach());
  }

  // the typo count sits between the characters and the ack because socket.io wants the ack last.
  //
  // every argument here came off the wire, so none of them is a given: the ack goes through
  // `ackOf`, and the two values are checked for the same reason.
  //
  // **every path answers.** the success one used to say nothing, so the client could not tell
  // a chunk that landed from one still in flight and had to assume the best — which left it
  // unable to offer a refused chunk again. it also left an ack registered per keystroke for
  // the whole race, none of which socket.io ever resolves
  type(string: unknown, typos: unknown, ack?: (error?: RaceRefusal) => void) {
    const { race } = this;

    const reject = ackOf(ack);
    const accept = () => reject();

    // a reported number rather than an observed one, so the most this can do is refuse a value
    // that is not one — a lane's Errors column has to hold something the client can render
    if (Number.isSafeInteger(typos) && (typos as number) >= 0) {
      this.typos = typos as number;
    }

    if (typeof string !== 'string') {
      reject('notTyping');
    }
    else if (race.status !== 'ongoing') {
      reject('notRunning');
    }
    else if (!this.rest.length) {
      reject('allTyped');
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

          // the race decides what a finish means for everyone else — it is what starts the
          // clock the rest of the field has left
          race.racerFinished();
        }

        accept();
      }
      else {
        reject('mismatch');
      }
    }
  }
}

export default Racer;
