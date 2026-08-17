import { Component } from 'react';
import { data, Link, useParams } from 'react-router';
import classnames from 'classnames';
import _ from 'lodash';
import type { Socket } from 'socket.io-client';

import { RACE_ID_LENGTH } from 'constants/race';
import { useActions, useSelector } from 'store/react';
import type { StoreActions } from 'store/types';

import Loader from 'components/Loader';

import Animal from 'components/Animal';
import Keypad from 'components/Keypad';
import TypingText from 'components/TypingText';

import Results from './Results';

import type { Route } from './+types/index';
import type {
  MovePayload, RaceStatus, RaceUser, RacerData,
} from './types';

import styles from './race.module.scss';

const base = '/race';

interface TrackProps {
  raceId: string;
  parentUrl: string;
  socket: Socket;
  typeChar: StoreActions['typeChar'];
  setCharToType: StoreActions['setCharToType'];
  // the race the visitor is in, which the mode's layout redirects them back to. a finished race
  // is not one to be sent back into, so the flag is what clears it
  setRace: StoreActions['setRace'];
  // this racer's own keystrokes, live. they are read here rather than in the result screen
  // because the session statistic is zeroed as the typing surface unmounts, and putting that
  // screen up is what unmounts it — so the flag snapshots them on the way past
  hits: number;
  typos: number;
  // a finished run, filed as a typing session. it is written from here for the reason the
  // server cannot write it: the client filters a typo out before it emits, so the race only
  // ever saw the characters that were right and cannot answer for accuracy
  processAddStatistic: StoreActions['processAddStatistic'];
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
  // how much of what this racer typed was right, as of the flag. null after a reload of a
  // finished race, where the keystrokes it would be counting are honestly gone
  accuracy: number | null;
  // the catalogue row this race's text came from, which the saved session is filed against
  textId: number | null;
  users?: RaceUser[] | null;
  counter?: number | null;
}

// the race below is driven by the socket rather than by the store — status, text and the
// other racers all arrive on a `move` event, and the handlers have to read the text as it
// stands at the keystroke — so it stays a class. `Track` renders it
class Track extends Component<TrackProps, TrackState> {
  sentText = '';

  // whether this run has been filed. there are two moments it can be — this racer's own last
  // character, and the flag for one who never got there — and the first of them to arrive is
  // the honest one, since `processAddStatistic` stamps the end as it is called: a racer who
  // finished and then watched the field come in for half a minute did not spend that half
  // minute typing
  saved = false;

  debounceSocketEmitType = _.throttle(() => {
    const {
      props: {
        socket,
      },
      state: {
        typed,
      },
    } = this;

    const forServer = typed!.slice(this.sentText.length, typed!.length);

    this.sentText += forServer;

    socket.emit('type', forServer, (error: string) => {
      // eslint-disable-next-line no-console
      console.error('error', error);
    });
  }, 300, { leading: false });

  state: TrackState = {
    status: null,
    error: null,
    typed: null,
    rest: null,
    typing: false,
    you: null,
    accuracy: null,
    textId: null,
    users: null,
    counter: null,
  };

  componentDidMount() {
    const {
      props: {
        raceId,
        socket,
      },
    } = this;

    socket
      .emit('get race', raceId, ((res: RacerData | string) => {
        if (_.isString(res)) {
          this.setState({
            error: res,
          });
        }
        else {
          let typing = false;

          if (res.status === 'ongoing') {
            const { time } = _.find(res.users, { id: res.you })!;

            // a racer who has already finished is watching the others come in
            typing = !time;
          }

          this.setState({ ...res, typing });

          this.sentText = res.typed || '';

          socket.on('move', this.handleMove);
        }
      }));
  }

  componentWillUnmount = () => {
    const {
      props: {
        socket,
      },
    } = this;

    socket.off('move', this.handleMove);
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

    this.setState(obj);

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
      },
      state: {
        typed,
        rest,
      },
    } = this;

    let wrong = true;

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

      this.debounceSocketEmitType();

      // the last character of the text: this racer has stopped typing, whatever the rest of
      // the field is still doing, so this is the moment their run is worth
      if (rest!.length === 1) {
        this.save();
      }
    }

    typeChar(char, wrong);
  };

  handleStart = () => {
    const {
      props: {
        socket,
      },
    } = this;

    socket.emit('start');
  };

  // the line takes the focus by itself as this lands, since the countdown has just told the
  // racer to type — see `useTypingLoop`
  start = () => {
    this.setState({ typing: true });
  };

  end = () => {
    const {
      props: {
        setRace,
        hits,
        typos,
      },
    } = this;

    this.setState({
      typing: false,
      accuracy: hits + typos > 0
        ? Math.round((hits / (hits + typos)) * 100)
        : null,
    });

    // a racer who never reached the last character stopped typing here rather than there, and
    // what they did type is still their typing. `save` writes once, so a finisher's run keeps
    // the end it already has
    this.save();

    // the race is over, so it is no longer the one the visitor is *in* — and while the store
    // still said it was, the mode's layout redirected them back here from anywhere under /race,
    // which is what a rematch would have run into
    setRace(null);
  };

  render() {
    const {
      props: {
        parentUrl,
      },
      state: {
        status,
        typed,
        rest,
        typing,
        you,
        accuracy,
        users,
        error,
        counter,
      },
    } = this;

    let content = <Loader className={styles.loader} size="30" />;

    if (error) {
      content = (
        <div className={styles.message}>
          <p>{error}.</p>
          <p>Go back to <Link to={parentUrl}>races</Link>.</p>
        </div>
      );
    }
    else if (status) {
      let statusContent;

      switch (status) {
        case 'created':
          statusContent = (
            <p className={styles.details}>
              Waiting for other players…
              {' '}
              <button
                type="button"
                onClick={this.handleStart}
              >
                Start game
              </button>
            </p>
          );
          break;
        case 'waiting at least one more racer':
          statusContent = <p className={styles.details}>Waiting at least one more player...</p>;
          break;
        case 'waiting for racers':
          statusContent = <p className={styles.details}>Time to start: {counter}</p>;
          break;
        case 'final countdown':
          statusContent = <p className={styles.countdown}>{counter === 0 ? 'Start' : counter}</p>;
          break;
        default:
      }

      content = (
        <>
          {statusContent}

          {/* past the flag the line and the board have nothing left to do, and what the race
              came to is worth the room they were taking. the lanes below stay either way —
              they are the record of what happened, and the numbers are what it meant */}
          {status === 'endend'
            ? (
              <Results
                users={users!}
                you={you!}
                textLength={(typed?.length ?? 0) + (rest?.length ?? 0)}
                accuracy={accuracy}
              />
            )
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

                {/* Keypad takes no props, so the spacing this page wants goes around it */}
                <div className={styles.keypad}>
                  <Keypad />
                </div>
              </>
            )}

          {users!.map(({
            id, name, progress, animal,
          }) => (
            // the place, the time and the speed used to be three spans of hardcoded text here —
            // 1st, 00:18:12, 158 chars/min — on class names no stylesheet answered for. what a
            // racer's standing is comes with the results screen; until then the lane says
            // nothing rather than saying the same wrong thing for everybody
            <p
              key={id}
              className={classnames(styles.user, { [styles.you]: id === you })}
            >
              <span className={styles.name}>{name}</span>
              <span className={styles.road}>
                <span className={styles.track}>
                  {/* the drawing is inline, so it takes the lane's own colour: ink for the
                      field and gold for yours, both from the rule beside .you. it used to be
                      a background-image out of public/images/transport/, which is a separate
                      document and could be handed no colour at all */}
                  <span
                    className={styles.runner}
                    style={{ left: `${progress * 100}%` }}
                  >
                    <Animal name={animal} className={styles.animal} />
                  </span>
                </span>
              </span>
            </p>
          ))}
        </>
      );
    }

    return content;
  }
}

// the id used to be read off the pathname with a regex, because v5's `race-:raceId(.{16})` had
// no v6 equivalent and a bare `:raceId` inside a nested <Routes> would have outranked the tabs.
// in a flat route table a static segment wins over a dynamic one, so quick-start and laps keep
// their own urls and this is an ordinary param — the length check the pattern used to do is here
export const loader = ({ params }: Route.LoaderArgs) => {
  if (params.raceId.length !== RACE_ID_LENGTH) {
    throw data(null, { status: 404 });
  }

  return null;
};

export { default as ErrorBoundary } from 'components/NotFound/boundary';

const Race = () => {
  const { raceId } = useParams();

  const { socket, hits, typos } = useSelector(({ race, main: { sessionStatistic } }) => ({
    socket: race.socket,

    // a press records only the side it landed on, so the other key is missing and
    // sumBy comes back NaN rather than zero
    hits: _.sumBy(sessionStatistic.presses, 'hits') || 0,
    typos: _.sumBy(sessionStatistic.presses, 'typos') || 0,
  }));

  const {
    typeChar, setCharToType, setRace, processAddStatistic,
  } = useActions();

  return (
    <Track
      raceId={raceId!}
      parentUrl={base}
      // the parent sets the socket before it renders a race, so there is always one here
      socket={socket!}
      typeChar={typeChar}
      setCharToType={setCharToType}
      setRace={setRace}
      hits={hits}
      typos={typos}
      processAddStatistic={processAddStatistic}
    />
  );
};

export default Race;
