import _ from 'lodash';

import {
  BOT_FACTORS, FIELD, racerIdentity, rank,
} from '../../../../constants/race.ts';
import Bot from './Bot.mts';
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

// how long a finished race stays findable by id. the results are worth answering for after
// the flag — a reload of that page should find the race rather than an error — and nothing
// is waiting on this to be able to start a new one: both lookups in store.mts already treat
// a finished race as over
const RESULTS_GRACE = 1000 * 60;

// a race nobody has touched for this long is abandoned rather than slow
const IDLE = 1000 * 60 * 60;

// how often the ongoing race re-reads every lane and broadcasts what moved
const POLL = 500;

// how long a lobby holds before another pacemaker joins it. it is the whole of the visitor's
// wait, so it is short: two of these and the countdown is running, which puts a lone visitor
// on the start line about ten seconds after they pressed Start. a real second racer arriving
// starts the race immediately instead
const FILL_EVERY = 2000;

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

  progress: number[] = [];

  // every timer this race has running, and they are fields so that `end` can stop them. a
  // countdown that kept ticking after the race was over used to walk the status machine on
  // past the finish
  idleTimeout?: NodeJS.Timeout;

  countdownTimeout?: NodeJS.Timeout;

  pollTimeout?: NodeJS.Timeout;

  finishTimeout?: NodeJS.Timeout;

  fillTimeout?: NodeJS.Timeout;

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
    clearTimeout(this.fillTimeout);

    this.racers.forEach(racer => {
      if (racer instanceof Bot) {
        racer.stop();
      }
    });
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

        this.countdownTimeout = setTimeout(go, 1000);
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
    clearTimeout(this.fillTimeout);

    this.racers.forEach(racer => {
      if (racer instanceof Bot) {
        racer.run();
      }
    });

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

  // a racer's socket went away. in the lobby they were never really in the race, so they go
  // entirely — a name nobody is behind would hold the countdown up and keep an animal out of
  // circulation. mid-race they keep their lane and their progress, since that is a fact about
  // the race and the others are still being ranked against it; what changes is that the field
  // stops waiting for them to finish
  dropRacer(racer: Racer) {
    if (this.isOpen) {
      this.racers = this.racers.filter(one => one !== racer);

      if (!this.racers.length) {
        this.end();

        return;
      }
    }
    else {
      racer.dropped = true;
    }

    this.move({ users: this.users });

    if (this.allDone) {
      this.end();
    }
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

    // and then the store forgets it. this used to be the other half of a `// todo: save race
    // to database and forget`, and the forgetting is the half that mattered: a finished race
    // nothing removed was one its racers stayed "in" for as long as the process lived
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

    // the first racer opens the lobby. it used to take a Start button, which meant a visitor
    // arriving alone sat in a room that had not begun waiting for anybody — pressing Start to
    // reach a race and then Start again to begin waiting for it
    this.waitMinimumRacers();

    // and a second *person* is what a lobby is held open for, so one arriving closes it
    if (this.status === 'waiting at least one more racer'
      && this.racers.length > 1) {
      this.waitRacers();
    }

    this.armFill();

    this.move({
      users: this.users,
    });

    return racer;
  }

  // who the next racer is on this track, human or not
  identity(seed?: string) {
    return racerIdentity(
      seed ?? String(this.racers.length),
      this.racers.map(({ animal: taken }) => taken),
    );
  }

  // a lobby nobody came to fills itself, one pacemaker at a time rather than all at once: they
  // arrive the way people would, and a visitor watching a lane appear every couple of seconds is
  // being shown what is happening rather than handed a field out of nowhere
  armFill() {
    clearTimeout(this.fillTimeout);

    if (!this.isFilling || this.racers.length >= FIELD) {
      return;
    }

    this.fillTimeout = setTimeout(() => this.addBot(), FILL_EVERY);
  }

  addBot() {
    if (!this.isFilling || this.racers.length >= FIELD) {
      return;
    }

    const index = this.racers.filter(racer => racer instanceof Bot).length;

    this.racers.push(new Bot({
      // no socket and no account, so nothing about this reaches the wire or a saved result —
      // `results()` keeps a row for a 'user' and this is not one
      participant: `${this.id}-pacemaker-${index}`,
      participantType: 'bot',
      text: this.text,
      race: this,
      factor: BOT_FACTORS[index] ?? BOT_FACTORS[BOT_FACTORS.length - 1],
      ...this.identity(`${this.id}-pacemaker-${index}`),
    }));

    // deliberately not `racers.length > 1` the way a person arriving is: a pacemaker joining
    // must not start the race, or the first one to turn up would end the filling and every
    // lone visitor would race exactly one of them
    if (this.racers.length >= FIELD) {
      this.waitRacers();
    }

    this.move({ users: this.users });

    this.armFill();
  }

  // the three statuses before the gun. `waiting for racers` is in it because that two-second
  // count is *for* a late arrival — and because a racer leaving during it has not raced, so
  // `dropRacer` should take their lane away rather than leave an abandoned one on the track
  get isOpen() {
    return ['created', 'waiting at least one more racer', 'waiting for racers'].includes(this.status);
  }

  // and the narrower one, which is what pacemakers are added on: still nobody to race, and
  // nothing counting down. it is deliberately *not* `isOpen` — the moment a second person
  // arrives the race is a real one, and filling it would put a machine in a race with people
  get isFilling() {
    return ['created', 'waiting at least one more racer'].includes(this.status);
  }

  // how fast the quickest person in this race is going, in characters a minute, or null before
  // anybody has typed anything. it is what the pacemakers set themselves to — the quickest
  // rather than the average, since a pacemaker slower than the field is not pacing anyone
  get humanPace() {
    const { startedAt } = this;

    if (!startedAt) {
      return null;
    }

    const elapsed = Date.now() - startedAt;

    const typed = this.racers
      .filter(racer => racer.participantType !== 'bot')
      .reduce((most, racer) => Math.max(most, racer.typed.length), 0);

    return elapsed > 0 && typed > 0 ? (typed * 60000) / elapsed : null;
  }

  // whether the race has anybody left to wait for. a dropped racer counts as done for this and
  // for nothing else — they are still on the track and still ranked
  get allDone() {
    return this.racers.length > 0 && this.racers.every(({ end, dropped }) => end || dropped);
  }

  get users(): RacerView[] {
    const { startedAt } = this;

    return this.racers.map(({
      id,
      name,
      animal,
      end,
      dropped,
      typed,
      participantType,
    }) => ({
      id,
      name,
      animal,
      dropped,
      // said out loud rather than hidden: see RacerView in types.mts
      bot: participantType === 'bot' ? true : undefined,
      // a racer cannot have finished before the gun, so one of these being absent means the
      // other is too — but the clock is the race's and the finish is the racer's, so both are
      // read rather than assumed
      time: end && startedAt ? end - startedAt : undefined,
      progress: typed.length / this.text.length,
    }));
  }

  get usersProgress() {
    return this.racers.map(({ typed }) => (
      typed.length / this.text.length
    ));
  }
}

export default Race;
