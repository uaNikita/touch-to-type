import { Component, useEffect, useRef } from 'react';
import * as _ from 'lodash-es';
import type { Socket } from 'socket.io-client';
import { Trans, useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

import Link from 'components/Link';
import { keyboards } from 'constants/languages';
import { RACE_LANGUAGE, RETURN_SECONDS } from 'constants/race';
import { useActions, useRaceActions, useSelector } from 'store/react';
import type { StoreActions } from 'store/types';

import Button from 'components/Button';

import Keypad from 'components/Keypad';
import { isKeyboardless } from 'components/KeyboardNeeded/keyboardless';
import ModeHead from 'components/ModeHead';
import Metronome from 'components/TypingActions/Metronome';
import TypingText from 'components/TypingText';

import Lanes from './Lanes';
import Pending from './Pending';
import Refused from './Refused';
import Results from './Results';
import raceRefusal from './refusal';
import useQuickStart from './useQuickStart';

import type {
  MovePayload, RaceStatus, RaceUser, RacerData,
} from './types';

import styles from './race.module.scss';

interface TrackProps {
  raceId: string;
  socket: Socket;
  typeChar: StoreActions['typeChar'];
  setCharToType: StoreActions['setCharToType'];
  addTouch: StoreActions['addTouch'];

  // this racer's own typo count, live, and the only way the rest of the field can be shown an
  // Errors column at all: a typo never leaves the browser as text, so nothing on the other side
  // of the wire can observe one — see `sendTyped`
  typos: number;

  // a finished run, filed as a typing session. it is written from here for the reason the
  // server cannot write it: the client filters a typo out before it emits, so the race only
  // ever saw the characters that were right and cannot answer for accuracy
  processAddStatistic: StoreActions['processAddStatistic'];
  // a rematch, and why it is handed in rather than asked for here: `useQuickStart` is a hook
  // and this is a class. the button sits at the top of the screen after the flag, where the
  // count was, so both of them are handled where the race's state is
  startAgain: () => void;
  startError: string | null;
  // the race is not there any more, and there is no result of it to read
  onGone: () => void;
  // the words, handed in for the reason `startAgain` is: useTranslation is a hook
  t: TFunction;
}

// null until the socket answers, and everything below reads it after that. `users` and
// `counter` are optional because a `move` brings only what its step changed, and
// setState leaves the rest of the race where it stands
interface TrackState {
  status: RaceStatus | null;
  error: string | null;
  typed: string | null;
  rest: string | null;
  // whether the line takes keystrokes: between the countdown and this racer's own finish, and
  // at no other point of a race they may be watching the rest of
  typing: boolean;
  // this racer's own id in the race, so their lane can be told from the others'
  you: string | null;
  // the catalogue row this race's text came from, which the saved session is filed against
  textId: number | null;
  users?: RaceUser[] | null;
  counter?: number | null;
  // how long the race has been running, as of the last thing the server said. it is kept in
  // state rather than read off the clock while rendering, so a lane's speed is exactly as old
  // as the broadcast that moved it — and nothing here has to hold a timer of its own
  elapsed: number | null;
}

// every race is typed in one language, so a visitor on another layout has to switch — the
// setting here, and their system layout with it, which is the half no app can do for them. the
// mode says so rather than handing them a text their keys cannot type.
//
// it reads the store itself instead of arriving as a prop: `Track` is a class, and this is the
// one thing on the screen that is about the visitor rather than about the race
const LanguageNote = () => {
  const { t } = useTranslation();
  const keyboard = useSelector(({ user }) => user.keyboard);

  const language = keyboards.find(({ name }) => name === keyboard)?.language;

  if (!language || language === RACE_LANGUAGE) {
    return null;
  }

  return (
    <p className={styles.note}>
      {t(`race.inLanguage.${RACE_LANGUAGE}`)}
      {' '}
      <Trans
        i18nKey={`race.yourKeyboard.${language}`}
        components={{ switch: <Link to="/settings/keypad" /> }}
      />
    </p>
  );
};

// a visitor back later than the race waits for them is handed a new one, and without a word of
// why it reads as the old one having lost their typing
const StoppedNote = () => {
  const { t } = useTranslation();
  const stopped = useSelector(({ race }) => race.stopped);

  return stopped && <p className={styles.note}>{t('race.stopped', { seconds: RETURN_SECONDS })}</p>;
};

// the race below is driven by the socket rather than by the store — status, text and the
// other racers all arrive on a `move` event, and the handlers have to read the text as it
// stands at the keystroke — so it stays a class. `Track` renders it
class Track extends Component<TrackProps, TrackState> {
  // what the server has confirmed it holds, which is what the next chunk is measured from
  sentText = '';

  // and the typo count it has been told, so a keystroke that moved neither is not worth a
  // round trip
  sentTypos = 0;

  // what separates the server's count of this racer's typos from this page's, which forgets its
  // own in a reload. the count goes up whole, so without this it would start over from zero
  typosBefore = 0;

  awaitingAck = false;

  // whether this run has been filed. there are two moments it can be — this racer's own last
  // character, and the flag for one who never got there — and the first of them to arrive is
  // the honest one, since `processAddStatistic` stamps the end as it is called: a racer who
  // finished and then watched the field come in for half a minute did not spend that half
  // minute typing
  saved = false;

  // when the gun went off, on this browser's own clock. it is anchored from the age the server
  // reports rather than from a timestamp it sends, so a visitor whose clock is ten minutes out
  // still reads the field's speeds right
  gunAt: number | null = null;

  sendTyped = _.throttle(() => {
    const {
      props: {
        socket,
      },
      state: {
        status,
        typed,
      },
    } = this;

    // the flag takes the typing surface away and the typo count with it, which reads below as a
    // count that changed — and the refusal of it used to be drawn over the result
    if (status === 'endend') {
      return;
    }

    const typos = this.typosBefore + this.props.typos;

    // one chunk on the wire at a time. `sentText` only moves once the server has taken one,
    // so a second emit before that ack would offer the same characters again — and the server
    // matches a chunk against the text it has *left*, so the repeat would be refused
    if (this.awaitingAck) {
      return;
    }

    const chunk = typed!.slice(this.sentText.length);

    // nothing the field has not been told: no characters since the last chunk, and no typo
    // since either. a typo alone is worth an emit — it moves nobody's lane but it is the
    // Errors column, and a burst of them used to go nowhere because there were no characters
    // to carry it. the count has to be part of the test as well, or the call the ack makes
    // below would keep the wire busy with empty chunks for the whole race
    if (!chunk && typos === this.sentTypos) {
      return;
    }

    this.awaitingAck = true;

    // the typo count rides along with the characters, and it is the only way the rest of the
    // field can be told: a typo never leaves here as text, so what the race sees is by
    // construction everything that was right. this is what fills the Errors column
    socket.emit('type', chunk, typos, (error?: string) => {
      this.awaitingAck = false;

      // both only move on the ack rather than on the emit. `sentText` used to move first, so a
      // chunk the server refused was never offered again: the racer typed to the end while the
      // server still held them mid-text, and nothing finished them but the 30 s deadline
      if (error) {
        // a chunk that crossed the flag on its way up is refused, and there is nothing in that
        // for somebody already reading the result
        if (this.state.status !== 'endend') {
          this.setState({ error });
        }

        return;
      }

      this.sentText += chunk;
      this.sentTypos = typos;

      // whatever happened while that was in flight has not been offered yet
      this.sendTyped();
    });
  }, 300, { leading: false });

  state: TrackState = {
    status: null,
    error: null,
    typed: null,
    rest: null,
    typing: false,
    you: null,
    textId: null,
    users: null,
    counter: null,
    elapsed: null,
  };

  // the ack arrives after a round trip, so this may already have unmounted by the time it
  // does — and everything it sets up would then outlive the component, on a socket that
  // hands the same listener a dead `this` on every broadcast
  mounted = false;

  componentDidMount() {
    this.mounted = true;

    this.sync();

    // the server says 'registered' again when a dropped connection is back
    this.props.socket.on('registered', this.sync);
  }

  // where the race stands, by the server's word: on the way in, and again after the connection
  // dropped. a chunk that was on the wire then is never answered, so nothing more goes out until
  // the server has said how far it got — waiting on that ack used to freeze the lane for good
  sync = () => {
    const {
      props: {
        raceId,
        socket,
        setCharToType,
      },
      state: {
        status,
      },
    } = this;

    // a result is final, and the server forgets it before the visitor has to
    if (status === 'endend') {
      return;
    }

    this.awaitingAck = true;

    socket
      .emit('get race', raceId, ((res: RacerData | string) => {
        if (!this.mounted) {
          return;
        }

        if (_.isString(res)) {
          // a race this page was in the middle of went while the connection was down — a restart,
          // or a lobby that let its lane go — so there is another to ask for rather than a
          // refusal to read
          if (this.state.status) {
            this.props.onGone();
          }
          else {
            this.setState({
              error: res,
            });
          }

          return;
        }

        // the lane is the server's word for which racer is us, so a payload without one
        // is a race this browser has no business drawing rather than something to throw on
        const you = _.find(res.users, { id: res.you });

        // a racer who has already finished is watching the others come in
        const typing = res.status === 'ongoing' && !you?.time;

        if (res.status === 'ongoing') {
          this.sentTypos = you?.errors ?? 0;

          // a reload forgot this page's count of typos. a connection that only dropped did not,
          // and the ones made meanwhile are still to be sent
          if (this.state.typed === null) {
            this.typosBefore = this.sentTypos - this.props.typos;
          }
        }

        // a race already running tells us how long ago it started, which is what puts this
        // browser's clock back on the race's after a reload. before the gun there is nothing
        // to anchor and every figure on the track is a dash
        if (res.elapsed) {
          this.gunAt = Date.now() - res.elapsed;
        }

        // what was typed while the connection was down is known only here
        const { typed, rest } = this.state;
        const line = typed && typed.length > res.typed.length
          ? { typed, rest: rest! }
          : { typed: res.typed, rest: res.rest };

        this.setState({
          ...res, ...line, typing, elapsed: res.elapsed ?? null,
        });

        if (typing) {
          setCharToType(line.rest[0] ?? null);
        }

        this.sentText = res.typed;
        this.awaitingAck = false;
        this.sendTyped();

        // once, however many times this is asked
        socket.off('move', this.handleMove).on('move', this.handleMove);

        // the flag may have fallen while nobody was listening
        if (res.status === 'endend') {
          this.save();
        }
      }));
  };

  componentWillUnmount = () => {
    const {
      props: {
        socket,
      },
    } = this;

    this.mounted = false;

    socket.off('move', this.handleMove).off('registered', this.sync);

    // the trailing emit is the one still in flight: it would fire 300 ms from now, on a
    // component nobody is looking at, over a socket the layout above is about to close
    this.sendTyped.cancel();
  };

  handleMove = (obj: MovePayload) => {
    const {
      props: {
        setCharToType,
      },
      state: {
        status,
        rest,
      },
    } = this;

    if (status !== 'ongoing'
      && obj.status === 'ongoing'
      && rest![0]) {
      setCharToType(rest![0]);
    }

    // the gun, and this is where the clock is anchored for everyone who saw it go off. a
    // `move` is sent every half second while the field is moving, so re-reading the age here
    // is what keeps the speeds on the lanes current without a timer of our own
    if (obj.status === 'start') {
      this.gunAt = Date.now();
    }

    this.setState({
      ...obj,
      elapsed: this.gunAt ? Date.now() - this.gunAt : null,
    });

    switch (obj.status) {
      case 'start':
        this.start();
        break;

      case 'endend':
        this.end();
        break;

      default:
    }
  };

  // one session per race, the way practice writes one per text and learn one per lesson. nobody
  // awaits it, and a visitor without an account writes nothing — `processAddStatistic` is the one
  // persisted thing whose client half is a no-op, since /statistic is behind an account.
  //
  // it files the run against the catalogue row, which has a consequence worth knowing: a text
  // raced is a text `pickText` will not hand this account in practice until the round comes
  // round again. that is the rule it already has — you have typed it — rather than a new one
  save = () => {
    const {
      props: {
        processAddStatistic,
      },
      state: {
        textId,
      },
    } = this;

    if (this.saved || textId === null) {
      return;
    }

    this.saved = true;

    processAddStatistic({ mode: 'race', textId });
  };

  typeChar = (char: string) => {
    const {
      props: {
        typeChar,
        setCharToType,
        addTouch,
      },
      state: {
        typed,
        rest,
      },
    } = this;

    // past the last character the line asks for nothing, so there is nothing to miss
    let wrong = !!rest!.length;

    // what the text asked for and what arrived, in that order — the typo is charged to the key
    // nobody could type rather than to whichever neighbour turned up instead. this mode was the
    // one that never did it, so a race counted no keystrokes at all: its accuracy at the flag
    // was always missing and the session it filed was empty
    if (rest![0]) {
      addTouch(rest![0], char);
    }

    if (rest![0] === char) {
      const newStrings = {
        typed: typed! + rest![0],
        rest: rest!.substring(1),
      };

      this.setState(newStrings);

      let charToType: string | null = null;

      if (newStrings.rest[0]) {
        [charToType] = newStrings.rest;
      }

      setCharToType(charToType);

      wrong = false;

      this.sendTyped();

      // the last character of the text: this racer has stopped typing, whatever the rest of
      // the field is still doing, so this is the moment their run is worth
      if (rest!.length === 1) {
        this.save();
      }
    }
    // a typo advances nobody, so nothing about the race changed — but it is a number the rest
    // of the field is shown, and this is what carries it up. not once the text is done: this
    // racer has finished, and `Racer.type` refuses anything more from them
    else if (rest!.length) {
      this.sendTyped();
    }

    typeChar(char, wrong);
  };

  // the line takes the focus by itself as this lands, since the countdown has just told the
  // racer to type — see `useTypingLoop`
  start = () => {
    this.setState({ typing: true });
  };

  end = () => {
    this.setState({ typing: false });

    // a racer who never reached the last character stopped typing here rather than there, and
    // what they did type is still their typing. `save` writes once, so a finisher's run keeps
    // the end it already has
    this.save();

    // and the store keeps saying this is the visitor's race, finished or not. it used to be
    // cleared here, because the mode's layout redirected anyone with a race back into it — with
    // the race no longer a url of its own there is nothing to redirect, and clearing it would
    // send the page straight off to ask for another one, over the top of the result.
    //
    // the server holds the same position for `RESULTS_GRACE`, which is what a reload comes back
    // to: the store is gone by then, and `get active race` names the finished race instead
  };

  // what the room is doing, in the words each state earns. one mechanism for all of them — a
  // sentence, and the count beside it where there is one to show. it lives level with the mode's
  // name rather than down by the lanes: a count is about what happens next, and among the lanes
  // it reads as part of what is happening now
  waiting() {
    const { props: { t }, state: { status, counter, users } } = this;

    switch (status) {
      // the lobby's clock, and it counts to the gun rather than to the end of its own stage —
      // so the number runs straight on into the three-two-one below without resetting. the words
      // are the only thing that changes when somebody arrives, and the number dropping with them
      // is the good news
      // every word of this changes on a socket event rather than on anything the visitor did,
      // so without a live region a screen reader sits through the whole lobby in silence and
      // is never told the gun has gone off — the one moment in this app where timing is the
      // point. `polite` here and `assertive` on the three-two-one below, which cannot wait
      case 'created':
      case 'waiting for racers':
        return (
          <span className={styles.what} role="status">
            {t(users && users.length > 1 ? 'race.startsIn' : 'race.waiting')}
            {typeof counter === 'number' && <span className={styles.count}>{counter}</span>}
          </span>
        );

      // the same clock, and the words are what changed: this one is counting the race in rather
      // than counting anybody else in
      case 'final countdown':
        return (
          <span className={styles.what} role="alert">
            {counter === 0
              ? <span className={styles.count}>{t('race.go')}</span>
              : <>{t('race.startsIn')}<span className={styles.count}>{counter}</span></>}
          </span>
        );

      // the lanes are the screen once the text is live, and after the flag they are the record.
      // neither has anything for this row to add
      default:
        return null;
    }
  }

  render() {
    const {
      props: {
        startAgain,
        startError,
        t,
      },
      state: {
        status,
        typed,
        rest,
        typing,
        you,
        users,
        error,
        elapsed,
      },
    } = this;

    // the socket knows of no such race — the id in the store outlived the process that had it,
    // which a restart does. there is nowhere to go back to now that the mode is one url, so
    // what is offered is the only thing that helps: another race
    if (error) {
      return (
        <div className={styles.refused}>
          <p className={styles.error}>{raceRefusal(t, error)}</p>

          <Button onClick={startAgain}>
            {t('race.start')}
          </Button>
        </div>
      );
    }

    if (!status) {
      return <Pending />;
    }

    const finished = status === 'endend';

    // whether the lanes are a standing yet. 'start' is the gun itself, which lasts one
    // broadcast, and before it there is no place and no speed to put in a column
    const started = ['start', 'ongoing', 'endend'].includes(status);

    // the text every racer was handed. the client knows it without being told, because it is
    // the text in front of it whichever side of the caret each character has reached
    const textLength = (typed?.length ?? 0) + (rest?.length ?? 0);

    return (
      <>
        <ModeHead
          mode="race"
          aside={(
            <div className={styles.state}>
              {this.waiting()}

              {/* where the count was, because it answers the same question: what happens next.
                  it asks for a race the same way the mode's own page does — see useQuickStart */}
              {finished && (
                <Button onClick={startAgain}>
                  {t('race.again')}
                </Button>
              )}
            </div>
          )}
        >
          {t('race.tagline')}
        </ModeHead>

        {!finished && <StoppedNote />}

        <LanguageNote />

        {/* the lanes are the screen: waiting, racing and finished are what happens in them
            rather than three screens of their own, which is why nothing about the table moves
            at the gun or at the flag */}
        <Lanes
          users={users!}
          you={you!}
          textLength={textLength}
          elapsed={elapsed}
          started={started}
          finished={finished}
        />

        {/* past the flag the line and the board have nothing left to do, and what the race came
            to is worth the room they were taking */}
        {finished
          ? <Results users={users!} you={you!} textLength={textLength} error={startError} />
          : (
            <>
              {/* the caret only while the race is on: between the countdown and the finish
                  there is a text on screen but nobody is typing it */}
              <TypingText
                typed={typed ?? ''}
                rest={rest ?? ''}
                caret={status === 'ongoing'}
                onType={this.typeChar}
                enabled={typing}
              />

              {/* Keypad takes no class, so the spacing this page wants goes around it */}
              <div className={styles.keypad}>
                <Keypad hideable />
              </div>

              {/* the readout is the lanes here, so of the bar the other modes carry only the
                  beat is wanted — the gear beside the line offers it in a race too */}
              <Metronome />
            </>
          )}
      </>
    );
  }
}

// the mode, and the whole of it: one url, and asking for a race, waiting in it, running it and
// reading what it came to are states rather than pages.
//
// the race id is not a url segment. it would buy nothing the store does not have — a reload
// finds the visitor's race through `get active race` — and a shared link must not join a
// stranger to a race already three quarters run.
// there is no Start button either: choosing Race is the whole of asking for one
const Race = () => {
  const { t } = useTranslation();
  const { socket, activeRace, typos } = useSelector(({ race, main: { sessionStatistic } }) => ({
    socket: race.socket,
    activeRace: race.active,

    // a press records only the side it landed on, so the other key is missing and
    // sumBy comes back NaN rather than zero
    typos: _.sumBy(sessionStatistic.presses, 'typos') || 0,
  }));

  const {
    typeChar, setCharToType, addTouch, processAddStatistic,
  } = useActions();

  const { setRace, setStopped } = useRaceActions();

  const { start, error } = useQuickStart();

  const startAgain = () => {
    setStopped(false);

    start();
  };

  // asked once per visit, and only when the visitor has no race to be shown — which the layout
  // has resolved before this renders, and which includes a race they have just finished: for a
  // minute after the flag the server still answers with it, so a reload lands back on the result
  // instead of being put straight into another race. `start` is a fresh function every render,
  // so the effect re-runs and this is what keeps it from asking for a second race each time
  const asked = useRef(false);

  //
  // nor on a screen with nothing to type on, which is shown the notice in place of this page:
  // hidden is not stopped, and a racer who can never type would hold a lane in somebody else's race
  useEffect(() => {
    // a race that is gone when the connection comes back — a restart, or a lobby that closed
    // without this visitor — leaves them with none, and is one to ask for again
    if (activeRace) {
      asked.current = false;

      return;
    }

    if (asked.current || isKeyboardless()) {
      return;
    }

    asked.current = true;

    start();
  }, [start, activeRace]);

  if (activeRace) {
    return (
      <Track
        // a rematch is a new race on the same page, so react would otherwise keep this instance
        // and never ask the socket about the one the visitor was just put in. the key is also
        // what unmounts the typing surface, which is what zeroes the session statistic between
        // one race and the next
        key={activeRace}
        raceId={activeRace}
        // the layout sets the socket before it renders anything under it
        socket={socket!}
        typeChar={typeChar}
        setCharToType={setCharToType}
        addTouch={addTouch}
        typos={typos}
        processAddStatistic={processAddStatistic}
        startAgain={startAgain}
        startError={error}
        onGone={() => setRace(null)}
        t={t}
      />
    );
  }

  if (error) {
    return <Refused refusal={error} onRetry={start} />;
  }

  return <Pending />;
};

export default Race;
