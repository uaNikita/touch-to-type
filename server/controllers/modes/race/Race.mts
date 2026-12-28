import * as _ from 'lodash-es';

import { CAPACITY, racerIdentity, rank } from '../../../../constants/race.ts';
import racesNamespace from './namespace.mts';
import Racer from './Racer.mts';

import type { LanguageName } from '../../../../constants/languages/types.ts';
import type { RaceResult } from '../../../queries/race.mts';
import type {
  MovePayload,
  RaceOptions,
  RaceSocket,
  RaceStatus,
  RacerData,
  RacerView,
} from './types.mts';

// how long the rest of the field has once the first racer crosses the line, or one who walks away
// at forty percent leaves everybody else watching a track that never ends
const FINISH_GRACE = 1000 * 30;

// how long a finished race is still answered for, which is how a reload finds its result again
// (`findFinishedByParticipant`). it holds nobody up: `findByParticipant` treats a race as over the
// moment the flag goes up.
//
// a minute rather than longer because it answers every arrival at the mode: inside it, somebody
// coming back from another page reads their last result instead of being put into a new race
const RESULTS_GRACE = 1000 * 60;

// a race nobody has touched for this long is abandoned rather than slow
const IDLE = 1000 * 60 * 60;

// how often the ongoing race re-reads every lane and broadcasts what moved
const POLL = 500;

// how long a racer whose connection went away is still expected back: a reload and a moment with no
// network look like leaving from here, and both are over in seconds
const RETURN_GRACE = 1000 * 10;

// the lobby runs on two clocks: the race goes off at whichever comes first, or in a full room

// the long one: the most anybody waits, measured from when the room opened and **never extended**,
// so a trickle of arrivals cannot hold the start line. it is also the "nobody came, run it alone"
// trigger, and every lone visitor pays for all of it: fifteen while the site is this quiet, and the
// one number here worth tuning on real traffic
const OPEN = 15;

// the short one: two people in a room is already a race, so what is left to wait for is stragglers.
// armed by the second racer, wound back by every one after them, and taken away again if the room
// drops back to one
const GRACE = 5;

// what the lobby's counter adds to reach the gun, since `finalCountdown` runs 3 · 2 · 1 · Go.
// without it the number resets from 1 back to 3 at the handover
const TO_THE_GUN = 3;

// the status machine. `RaceStatus` in types.mts lists its states in the order this walks them
class Race {
  id: string;

  type: string;

  language: LanguageName;

  text: string;

  textId: number;

  onEnd: RaceOptions['onEnd'];

  onResults: RaceOptions['onResults'];

  racers: Racer[] = [];

  status: RaceStatus = 'created';

  // when the gun went off. one clock for the whole field rather than one per racer, which is what
  // makes two times in one race comparable
  startedAt?: number;

  counter = 0;

  // the last thing the poll broadcast, to tell a tick that changed something from one that did not
  lanes: (number | boolean)[] = [];

  // every timer this race has running is a field, so that `end` can stop it: a countdown that kept
  // ticking would walk the status machine on past the finish
  idleTimeout?: NodeJS.Timeout;

  countdownTimeout?: NodeJS.Timeout;

  pollTimeout?: NodeJS.Timeout;

  finishTimeout?: NodeJS.Timeout;

  lobbyTimeout?: NodeJS.Timeout;

  // the two deadlines, as epoch milliseconds. `openAt` is never moved, and `graceAt` only exists
  // while there is somebody to race
  openAt?: number;

  graceAt?: number;

  resultsTimeout?: NodeJS.Timeout;

  constructor({
    id, type, language, text, textId, onEnd, onResults,
  }: RaceOptions) {
    this.id = id;
    this.type = type;
    this.language = language;
    this.text = text;
    this.textId = textId;
    this.onEnd = onEnd;
    this.onResults = onResults;

    this.updateLastActionDate();
  }

  updateLastActionDate() {
    clearTimeout(this.idleTimeout);

    // `end` broadcasts, which comes back here, and would arm the timer of a finished race
    if (this.status === 'endend') {
      return;
    }

    this.idleTimeout = setTimeout(() => {
      this.end();
    }, IDLE);
  }

  clearTimers() {
    clearTimeout(this.idleTimeout);
    clearTimeout(this.countdownTimeout);
    clearTimeout(this.pollTimeout);
    clearTimeout(this.finishTimeout);
    clearTimeout(this.lobbyTimeout);
  }

  getRacer({ participant }: { participant: string }) {
    const racer = _.find(this.racers, (p: Racer) => p.participant === participant);

    return racer || null;
  }

  getRacerData(racer: Racer) {
    const result: RacerData = {
      status: this.status,
      typed: racer.typed,
      rest: racer.rest,
      textId: this.textId,
      users: this.users,
      you: racer.id,
    };

    if (['waiting for racers', 'final countdown'].includes(this.status)) {
      result.counter = this.counter;
    }

    // so that a racer who reloaded can put their own clock back on the race's, see
    // RacerData.elapsed. not on a `move`: a client that saw the start already has the anchor
    if (this.startedAt) {
      result.elapsed = Date.now() - this.startedAt;
    }

    return result;
  }

  move(opt?: MovePayload) {
    this.updateLastActionDate();

    // every racer's socket is in a room named after the race, so one that goes away drops out of
    // the broadcast on its own
    racesNamespace.to(this.id).emit('move', {
      status: this.status,
      ...opt,
    });
  }

  // the only thing that reads the two deadlines. it re-reads them every second, so an arrival or a
  // departure moves the start by changing a deadline and calling this again.
  //
  // what it broadcasts is seconds to the *gun*, not to the end of the lobby: the visitor is waiting
  // to type
  lobbyTick() {
    if (this.status !== 'waiting for racers') {
      return;
    }

    clearTimeout(this.lobbyTimeout);

    // nobody left to wait for
    if (this.racers.length >= CAPACITY) {
      this.finalCountdown();

      return;
    }

    const deadline = Math.min(this.openAt!, this.graceAt ?? Infinity);
    const left = Math.ceil((deadline - Date.now()) / 1000);

    if (left <= 0) {
      this.finalCountdown();

      return;
    }

    this.counter = left + TO_THE_GUN;

    this.move({ counter: this.counter });

    this.lobbyTimeout = setTimeout(() => this.lobbyTick(), 1000);
  }

  // the door is shut from here on (`isJoinable`), so nobody is put into a race a second from its
  // gun
  finalCountdown() {
    if (this.status !== 'waiting for racers') {
      return;
    }

    // a tick of the lobby still in flight would broadcast a count over this one
    clearTimeout(this.lobbyTimeout);

    this.status = 'final countdown';

    this.counter = 3;

    const go = () => {
      if (this.counter > -1) {
        this.move({ counter: this.counter });

        this.countdownTimeout = setTimeout(go, 1000);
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

    this.startedAt = Date.now();

    clearTimeout(this.lobbyTimeout);

    this.move();

    this.status = 'ongoing';
    this.lanes = this.lanesState;

    this.move();

    const go = () => {
      const state = this.lanesState;

      if (!_.isEqual(this.lanes, state)) {
        this.lanes = state;

        this.move({
          users: this.users,
        });
      }

      if (this.allDone) {
        this.end();
      }
      else {
        this.pollTimeout = setTimeout(go, POLL);
      }
    };

    go();
  }

  // the first racer over the line starts the clock on the rest of the field, and the last one ends
  // the race outright rather than waiting for the poll to see it
  racerFinished() {
    if (this.allDone) {
      this.end();

      return;
    }

    if (!this.finishTimeout) {
      this.finishTimeout = setTimeout(() => this.end(), FINISH_GRACE);
    }
  }

  // a racer's socket went away. before the gun they were never really in the race, so their lane
  // goes: it would keep an animal out of circulation and never move. after it they keep their lane
  // and their progress, which the others are ranked against, and the field stops waiting.
  //
  // an empty lobby ends here; a track everybody has left or finished ends on the poll, once nobody
  // is expected back. a departure can only bring the start *forward*: `openAt` never moves, and the
  // short clock goes when the room drops back to one, with no stragglers left to wait for
  dropRacer(racer: Racer) {
    // a finished race is still readable for a minute, and a visitor who navigated out of one and
    // came back would find their own lane labelled *left*
    if (this.status === 'endend') {
      return;
    }

    if (this.isOpen) {
      this.racers = this.racers.filter(one => one !== racer);

      if (!this.racers.length) {
        this.end();

        return;
      }

      if (this.racers.length < 2) {
        this.graceAt = undefined;
      }

      this.lobbyTick();
    }
    else {
      racer.droppedAt = Date.now();
    }

    this.move({ users: this.users });
  }

  // what the race came to, per racer: the place and the size of the field, which only this side
  // saw. a typo is what only the client saw, so the client writes the session, and this the result.
  //
  // `onResults` does something with it, a callback rather than a query import: that would put a
  // connection pool in the module graph of every test that constructs a race.
  //
  // anonymous racers are left out, as they are of typing sessions: /race/laps is behind an account
  results(): RaceResult[] {
    const ranked = rank(this.users);
    const { racers, id: raceId, textId } = this;

    return ranked
      .map((view, index) => {
        const racer = racers.find(({ id }) => id === view.id);

        if (racer?.participantType !== 'user') {
          return null;
        }

        return {
          userId: racer.participant,
          raceId,
          textId,
          animal: racer.animal,
          place: index + 1,
          fieldSize: ranked.length,
          timeMs: view.time,
          progress: view.progress,
        };
      })
      .filter(result => result !== null);
  }

  end() {
    if (this.status === 'endend') {
      return;
    }

    this.clearTimers();

    this.status = 'endend';

    this.onResults?.(this.results());

    this.move({ users: this.users });

    this.racers.forEach(racer => racer.detach());

    // then the store forgets it, or its racers stay "in" it for as long as the process lives
    this.resultsTimeout = setTimeout(() => this.onEnd?.(this), RESULTS_GRACE);
  }

  addRacer(socket: RaceSocket) {
    const racer = new Racer({
      participant: socket.participant,
      participantType: socket.type,
      socket,
      text: this.text,
      race: this,
      ...this.identity(),
    });

    this.racers.push(racer);

    // the first racer opens the lobby, and starts the one clock that is never moved again
    if (this.status === 'created') {
      this.status = 'waiting for racers';
      this.openAt = Date.now() + OPEN * 1000;
    }

    // everybody after the first winds the short one back rather than starting the race, or a third
    // arriving a second later would find the door shut
    if (this.racers.length > 1) {
      this.graceAt = Date.now() + GRACE * 1000;
    }

    this.lobbyTick();

    this.move({
      users: this.users,
    });

    return racer;
  }

  // an animal this race has not handed out yet, so no two lanes carry the same drawing
  identity() {
    return racerIdentity(this.racers.map(({ animal: taken }) => taken));
  }

  // every status before the gun: a racer who leaves in one of them has not raced, so `dropRacer`
  // takes their lane away rather than leaving an abandoned one on the track
  get isOpen() {
    return ['created', 'waiting for racers', 'final countdown'].includes(this.status);
  }

  // whether a newcomer may be put in, which is narrower than `isOpen`: that is still true a second
  // before the gun, when handing somebody a text they have no time to read is the worst thing the
  // mode can do to them
  get isJoinable() {
    return ['created', 'waiting for racers'].includes(this.status)
      && this.racers.length < CAPACITY;
  }

  // whether the race has anybody left to wait for. a racer away for longer than RETURN_GRACE
  // counts as done for this and for nothing else — they are still on the track and still ranked
  get allDone() {
    const { racers } = this;
    const gone = Date.now() - RETURN_GRACE;

    return racers.length > 0
      && racers.every(({ end, droppedAt }) => end || (droppedAt && droppedAt <= gone));
  }

  get users(): RacerView[] {
    const { startedAt } = this;

    return this.racers.map(({
      id,
      adjective,
      animal,
      end,
      dropped,
      typed,
      typos,
    }) => ({
      id,
      adjective,
      animal,
      dropped,
      errors: typos,
      // never one without the other, but the clock is the race's and the finish is the racer's
      time: end && startedAt ? end - startedAt : undefined,
      progress: typed.length / this.text.length,
    }));
  }

  // what the poll compares one tick against the last. typos as well as progress, since a racer
  // stuck on a hard key is not moving and their error count would sit still on every other screen;
  // and `dropped`, so that a racer who came back stops reading as gone
  get lanesState() {
    return this.racers.flatMap(({ typed, typos, dropped }) => [
      typed.length / this.text.length,
      typos,
      dropped,
    ]);
  }
}

export default Race;
