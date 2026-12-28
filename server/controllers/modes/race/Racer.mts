import crypto from 'node:crypto';

import ackOf from './ack.mts';

import type { Adjective, RaceRefusal } from '../../../../constants/race.ts';
import type Race from './Race.mts';
import type { RaceSocket, RacerOptions } from './types.mts';

class Racer {
  participant: string;

  participantType: RacerOptions['participantType'];

  socket: RaceSocket;

  text: string;

  race: Race;

  animal: string;

  adjective: Adjective;

  // what the rest of the field is told this racer is. `participant`, the account id or the
  // anonymous cookie token, stays on this side of the wire
  id = crypto.randomBytes(6).toString('hex');

  typed = '';

  rest: string;

  // set when the last character lands, and the only thing that tells a finished racer from one
  // still typing
  end?: number;

  // when their socket went away mid-race, and nothing while they are on one. the race waits
  // `RETURN_SECONDS` for them: see `allDone`
  droppedAt?: number;

  // told to us rather than seen, since a typo never leaves the browser: see RacerView.errors
  typos = 0;

  // takes this racer's listeners off each socket they have been on — see `detach`
  detachers: (() => void)[] = [];

  constructor({
    participant, participantType, socket, text, race, animal, adjective,
  }: RacerOptions) {
    this.participant = participant;
    this.participantType = participantType;
    this.socket = socket;
    this.text = text;
    this.race = race;
    this.animal = animal;
    this.adjective = adjective;

    this.rest = text;

    this.setSocket(socket);
  }

  get dropped() {
    return this.droppedAt !== undefined;
  }

  setSocket(socket: RaceSocket) {
    this.socket = socket;
    this.droppedAt = undefined;

    const { race } = this;

    // the room is what Race.move broadcasts to, so a new socket has to be put in it again
    socket.join(race.id);

    const onType = this.type.bind(this);

    const onDisconnect = () => {
      // the old socket of a racer who came back on a new one is what a reconnect looks like
      if (this.socket === socket) {
        race.dropRacer(this);
      }
    };

    socket.on('type', onType).on('disconnect', onDisconnect);

    this.detachers.push(() => socket.off('type', onType).off('disconnect', onDisconnect));
  }

  // a finished race stops listening. the socket outlives it and carries the rematch, whose first
  // characters this racer would otherwise refuse as `notRunning` before the new one is asked
  detach() {
    this.detachers.forEach(detach => detach());
  }

  // every argument here came off the wire, so none of them is a given: the ack goes through
  // `ackOf`, and both values are checked. the typo count sits before the ack because socket.io
  // wants the ack last.
  //
  // **every path answers**, success included, or the client could not tell a chunk that landed from
  // one still in flight, nor offer a refused one again
  type(string: unknown, typos: unknown, ack?: (error?: RaceRefusal) => void) {
    const { race } = this;

    const reject = ackOf(ack);
    const accept = () => reject();

    // a lane's errors have to be something the client can render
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

          // this is what starts the clock the rest of the field has left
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
