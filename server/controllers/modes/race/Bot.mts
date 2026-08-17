// a pacemaker: a racer with no socket, driven by a timer.
//
// it exists because a race needed a second human to be there at the same moment, which for a
// mode nobody has heard of yet means it needed one to never happen. what it is *not* is an
// opponent to be beaten by — see BOT_FACTORS in constants/race.ts for the arithmetic, and the
// short version is that the field is set to the visitor's own pace a few seconds in, with one
// pacemaker deliberately under it. a race you always lose teaches nothing except that you
// are slow.
//
// it types through `Racer.type`, the same path a socket's characters take, so finishing, the
// deadline it arms for the rest of the field and every count downstream are the ones that
// already existed. the only thing it does that a person does not is decide *when*.

import { BOT_CPM, botCpm } from '../../../../constants/race.ts';
import Racer from './Racer.mts';

import type { RacerOptions } from './types.mts';

// how often it decides whether to type. the race broadcasts progress every 500 ms, so anything
// finer than this is invisible, and anything coarser makes a lane jump
const TICK = 200;

// how long to watch the visitor before fixing a speed. long enough to be a reading rather than
// a first keystroke, short enough that most of the race is run at the calibrated pace
const CALIBRATE_AFTER = 4000;

// a tick where nothing is typed. people look away, find a key, and start again, and a pacemaker
// that advances by exactly the same amount every fifth of a second reads as a machine
const HESITATION = 0.04;

// and how much the rest of the ticks vary either side of the pace
const WOBBLE = 0.35;

export interface BotOptions extends RacerOptions {
  // this pacemaker's multiple of the visitor's pace — one of BOT_FACTORS
  factor: number;
}

class Bot extends Racer {
  // filled by the `_.defaults` in Racer's constructor, so it is `declare` like the rest
  declare factor: number;

  // what it runs at, in characters per minute. it starts at the default and is set once
  cpm = BOT_CPM;

  // characters owed but not yet whole. the pace is a fraction of a character per tick at any
  // sane speed, so this is what keeps a slow pacemaker moving at all
  due = 0;

  calibrated = false;

  startedAt = 0;

  timer?: NodeJS.Timeout;

  // only here to widen what the constructor accepts by the one option Racer does not know
  // about. `factor` is filled by the `_.defaults` in there like every other field
  constructor(options: BotOptions) {
    super(options);
  }

  // called when the gun goes off, and only then: a pacemaker sitting in a lobby is waiting
  // like everybody else
  run() {
    this.startedAt = Date.now();

    this.timer = setInterval(() => this.tick(), TICK);
  }

  stop() {
    clearInterval(this.timer);

    this.timer = undefined;
  }

  tick() {
    if (!this.rest.length) {
      this.stop();

      return;
    }

    if (!this.calibrated && Date.now() - this.startedAt >= CALIBRATE_AFTER) {
      this.calibrate();
    }

    if (Math.random() < HESITATION) {
      return;
    }

    this.due += (this.cpm / 60000) * TICK * (1 + (Math.random() - 0.5) * 2 * WOBBLE);

    const characters = Math.floor(this.due);

    if (characters < 1) {
      return;
    }

    this.due -= characters;

    // through the same door a socket's characters come in by, so the finish, the deadline it
    // arms and the progress the poll reads are all the ones that already exist. it types what
    // is next, so it never types a wrong one — and the callback is where that would be said
    this.type(this.rest.slice(0, characters), () => {});
  }

  // once, a few seconds in. after this the pacemaker is a fixed speed and the race is a real
  // one: type faster than you were and you win, ease off and you do not
  calibrate() {
    this.calibrated = true;

    const pace = this.race.humanPace;

    // nobody has typed anything yet — an empty lobby's worth of humans, or a visitor still
    // finding the keyboard. the default is a better guess than zero
    if (pace) {
      this.cpm = botCpm(pace, this.factor);
    }
  }
}

export default Bot;
