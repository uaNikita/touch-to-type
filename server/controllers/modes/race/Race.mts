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

// how long the rest of the field has once the first racer crosses the line. without it a
// racer who walks away at forty percent leaves everybody else watching a track that never
// ends, since the race only used to finish when every single lane reached the flag
const FINISH_GRACE = 1000 * 30;

// how long a finished race is still answered for, which is the whole of how long a result
// outlives the race that produced it. `findFinishedByParticipant` is what names one to a
// browser that has lost the id — a reload — and `get race` draws it from the race itself.
//
// nothing is waiting on this to be able to start a new race: `findByParticipant` treats a
// finished race as over the moment the flag goes up, so **Race again** is never held by it.
//
// a minute rather than longer because it answers every arrival at the mode and not only a
// reload: inside the window, somebody coming back from another page reads their last result
// instead of being put straight into a new race, and a minute is about as long as that is
// welcome rather than in the way
const RESULTS_GRACE = 1000 * 60;

// a race nobody has touched for this long is abandoned rather than slow
const IDLE = 1000 * 60 * 60;

// how often the ongoing race re-reads every lane and broadcasts what moved
const POLL = 500;

// how long a racer whose connection went away is still expected back. a reload and a moment with
// no network look like leaving from here, and both are over in seconds — without this a race run
// alone was called the instant the line blinked
const RETURN_GRACE = 1000 * 10;

// the lobby runs on two clocks, and the whole of the start rule is that the race goes off at
// whichever comes first — plus a full room, which has nothing left to wait for.

// the long one: the most anybody waits, measured from when the room opened, and **never
// extended**. that is what makes a trickle of arrivals structurally unable to hold the start
// line, with no cap bolted on beside it. it is also the "nobody came, run it alone" trigger, so
// every second of it is paid by every lone visitor to buy a chance that a second one turns up —
// fifteen while the site is this quiet, and the one number here worth tuning on real traffic
const OPEN = 15;

// the short one: two people in a room is already a race, so what is left to wait for is
// stragglers rather than company. armed by the second racer, wound back by every one after
// them, and taken away again if the room drops back to one
const GRACE = 5;

// what the counter has to add to reach the gun: `finalCountdown` runs 3 · 2 · 1 · Go. without it
// the number resets from 1 back to 3 at the handover, which reads as the start slipping away
const TO_THE_GUN = 3;

// the status machine, and `RaceStatus` in types.mts lists its states in the order this
// walks them. every step broadcasts through `move`, so the client follows the same order
class Race {
  // _.defaults fills these out of the options object, so nothing is emitted
  // for them and the constructor body is what creates them — see Racer
  declare id: string;

  declare type: string;

  declare language: LanguageName;

  declare text: string;

  declare textId: number;

  declare onEnd?: (race: Race) => void;

  declare onResults?: (results: RaceResult[]) => void;

  racers: Racer[];

  status: RaceStatus;

  startDate: number;

  // when the gun went off, and the anchor every racer's time is measured from. one clock for
  // the whole field rather than one per racer: they are handed the same text at the same
  // moment, and that is the whole of what makes two times in one race comparable
  startedAt?: number;

  counter = 0;

  // the last thing the poll broadcast, so it can tell a tick that changed something from one
  // that did not — see `lanesState`
  lanes: (number | boolean)[] = [];

  // every timer this race has running, and they are fields so that `end` can stop them. a
  // countdown that kept ticking after the race was over used to walk the status machine on
  // past the finish
  idleTimeout?: NodeJS.Timeout;

  countdownTimeout?: NodeJS.Timeout;

  pollTimeout?: NodeJS.Timeout;

  finishTimeout?: NodeJS.Timeout;

  lobbyTimeout?: NodeJS.Timeout;

  // the two deadlines, as epoch milliseconds. `openAt` is set once when the room opens and is
  // never moved; `graceAt` only exists while there is somebody to race
  openAt?: number;

  graceAt?: number;

  resultsTimeout?: NodeJS.Timeout;

  constructor(options: RaceOptions) {
    _.defaults(this, options);

    this.racers = [];
    this.status = 'created';

    this.startDate = Date.now();

    this.updateLastActionDate();
  }

  updateLastActionDate() {
    clearTimeout(this.idleTimeout);

    // a finished race has nothing left to go idle, and `end` broadcasts — which comes back
    // through here, so without this the last move of a race would arm the timer again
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

    // how long ago the gun went off, so a racer who reloaded can put their own clock back on
    // the race's — see RacerData.elapsed. it is not on a `move`, which is sent every half
    // second: a client that saw the start already has the anchor
    if (this.startedAt) {
      result.elapsed = Date.now() - this.startedAt;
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

  // the lobby's own clock, and the only thing that reads the two deadlines. it re-reads them
  // every second rather than trusting a timer to have been right, so an arrival or a departure
  // can move the answer simply by changing a deadline and calling this again.
  //
  // what it broadcasts is seconds to the *gun*, not to the end of the lobby — the visitor is
  // waiting to type, and the stage they are waiting in is our business rather than theirs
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

  // three-two-one, and the door is shut: `isJoinable` stops here, so nobody is put into a race
  // a second from its own gun
  finalCountdown() {
    if (this.status !== 'waiting for racers') {
      return;
    }

    // the lobby is over however it ended — a deadline reached or the room filling — and a tick
    // of it still in flight would broadcast a count belonging to this countdown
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

    // the lobby is closed, so nothing else is joining it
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

  // the first racer over the line starts the clock on the rest of the field, and the last one
  // ends the race outright. it used to be the poll's business alone, and the poll can only see
  // a finish half a second after it happened
  racerFinished() {
    if (this.allDone) {
      this.end();

      return;
    }

    if (!this.finishTimeout) {
      this.finishTimeout = setTimeout(() => this.end(), FINISH_GRACE);
    }
  }

  // a racer's socket went away, and which of the two things that means depends on whether the
  // gun has gone off. before it they were never really in the race, so they go entirely — a
  // name nobody is behind would keep an animal out of circulation and stand on the grid as a
  // lane that never moves. after it they keep their lane and their progress, since that is a
  // fact about the race and the others are still ranked against it; what changes is that the
  // field stops waiting for them.
  //
  // this matters more than it did. while a lobby filled itself with pacemakers a race always
  // had somebody in it, and now the last racer leaving is an ordinary thing rather than an
  // edge: an empty lobby ends here, and a track everybody has left or finished ends on the poll,
  // once nobody is expected back.
  //
  // a departure can only ever bring the start *forward*. `openAt` never moves, and the short
  // clock is taken away when the room drops back to one — the thing it was waiting for was
  // stragglers to a race, and there is no race to be a straggler to any more
  dropRacer(racer: Racer) {
    // a race that is over has nobody left to wait for and no lane to take away, so a socket
    // going away after the flag means nothing at all. it used to mark the racer `dropped` and
    // broadcast into a room the race had already emptied — and since a finished race is still
    // readable for a minute, a visitor who navigated out of one and came back to read it found
    // their own lane labelled *left*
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

  // what the race came to, per racer, and the half of a finished race only this side can work
  // out: the place and the size of the field are facts about the whole track, where accuracy is
  // a fact only the client saw — it filters a typo out before it emits, so what arrived here is
  // by construction everything that was right. the client writes the session; this decides the
  // result, and `onResults` is what does something with it.
  //
  // a callback rather than a query import, for the reason `onEnd` is one: this class has no
  // business knowing whether results are kept, and importing the query would put a connection
  // pool in the module graph of every test that constructs a race.
  //
  // anonymous racers are left out on the same terms typing sessions leave them out: /race/laps is
  // behind an account, and what they get is the whole result on screen at the flag instead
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

    // and then the store forgets it: a finished race nothing removed is one its racers stay
    // "in" for as long as the process lives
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

    // the first racer opens the lobby, and starts the one clock that is never moved again. it
    // used to take a Start button, which meant a visitor arriving alone sat in a room that had
    // not begun waiting for anybody — pressing Start to reach a race and then Start again to
    // begin waiting for it
    if (this.status === 'created') {
      this.status = 'waiting for racers';
      this.openAt = Date.now() + OPEN * 1000;
    }

    // and everybody after the first winds the short one back rather than starting the race. a
    // second racer used to set it going on the spot, which meant a third arriving a second later
    // found the door shut and opened an empty room of their own
    if (this.racers.length > 1) {
      this.graceAt = Date.now() + GRACE * 1000;
    }

    this.lobbyTick();

    this.move({
      users: this.users,
    });

    return racer;
  }

  // who the next racer is on this track: an animal drawn from whatever this race has not
  // handed out yet, so no two lanes carry the same drawing
  identity() {
    return racerIdentity(this.racers.map(({ animal: taken }) => taken));
  }

  // every status before the gun, which is every status a racer can leave without having raced —
  // so `dropRacer` takes their lane away rather than leaving an abandoned one on the track.
  // three-two-one is in it for that reason: somebody who walks off a start line was never in
  // the race
  get isOpen() {
    return ['created', 'waiting for racers', 'final countdown'].includes(this.status);
  }

  // and whether a newcomer may be put in, which is a narrower question than the one above and
  // was the same predicate until it was wrong: `isOpen` says nobody has raced yet, and that is
  // still true a second before the gun — when handing somebody a text they have no time to read
  // is the worst thing the mode can do to them. the door shuts when the start is decided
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
      // a racer cannot have finished before the gun, so one of these being absent means the
      // other is too — but the clock is the race's and the finish is the racer's, so both are
      // read rather than assumed
      time: end && startedAt ? end - startedAt : undefined,
      progress: typed.length / this.text.length,
    }));
  }

  // what the poll compares one tick against the last, and the whole of why it is a lane's
  // typos as well as its progress: a racer stuck on a hard key is not moving, and without the
  // second half of this their error count would sit still on everybody else's screen until
  // they got past it. and whether they are away, so a racer who came back stops reading as gone
  get lanesState() {
    return this.racers.flatMap(({ typed, typos, dropped }) => [
      typed.length / this.text.length,
      typos,
      dropped,
    ]);
  }
}

export default Race;
