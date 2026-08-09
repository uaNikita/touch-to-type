import { Component } from 'react';
import { data, Link, useParams } from 'react-router';
import _ from 'lodash';
import type { Socket } from 'socket.io-client';

import { useActions, useSelector } from 'store/react';
import type { StoreActions } from 'store/types';

import Loader from 'components/Loader';

import Keypad from 'components/Keypad';
import TypingText from 'components/TypingText';

import type { Route } from './+types/index';

import styles from './race.module.scss';

const base = '/race';

// server/controllers/modes/race/Race.mts mints the id, and this is how long it is
const ID_LENGTH = 16;

// the statuses Race.mts moves a race through. `endend` is
// the string it sets — a typo, but the one the protocol carries
type RaceStatus
  = | 'created'
    | 'waiting at least one more racer'
    | 'waiting for racers'
    | 'final countdown'
    | 'start'
    | 'ongoing'
    | 'endend';

// one racer as Race.mts puts them on the wire: `end` is there only once they finish
interface RaceUser {
  id: string;
  transport: string;
  progress: number;
  start: number;
  end?: number;
}

// the `get race` acknowledgement, which answers a message instead when there is no such
// race. the counter comes with the two counting statuses and with no other
interface RacerData {
  status: RaceStatus;
  typed: string;
  rest: string;
  users: RaceUser[];
  counter?: number;
}

// a `move` always carries the status, plus whichever of the countdown and the racers the
// step it announces changed
interface MovePayload {
  status: RaceStatus;
  counter?: number;
  users?: RaceUser[];
}

interface TrackProps {
  raceId: string;
  parentUrl: string;
  userId: string | null;
  socket: Socket;
  typeChar: StoreActions['typeChar'];
  setCharToType: StoreActions['setCharToType'];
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
  users?: RaceUser[] | null;
  counter?: number | null;
}

// the race below is driven by the socket rather than by the store — status, text and the
// other racers all arrive on a `move` event, and the handlers have to read the text as it
// stands at the keystroke — so it stays a class. `Track` renders it
class Track extends Component<TrackProps, TrackState> {
  sentText = '';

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
    users: null,
    counter: null,
  };

  componentDidMount() {
    const {
      props: {
        raceId,
        socket,
        userId,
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
            const { progress } = _.find(res.users, {
              id: userId!,
            })!;

            // a racer who has already finished is watching the others come in
            typing = progress !== 1;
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
    this.setState({ typing: false });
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

          {/* the caret only while the race is on: between the countdown and the finish there
              is a text on screen but nobody is typing it */}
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

          {users!.map(({ id, progress, transport }) => (
            <p key={id} className={styles.user}>
              <span className={styles.name}>{id}</span>
              <span className={styles.road}>
                <span className={styles.track}>
                  <span className="place">1</span>
                  <span className="time">00:18:12</span>
                  <span className="speed">158 chars/min</span>
                  {/* the icon is one of the 30 names in server/utils/transports.mts
                      and the file is served from public/, so the url is fixed and the
                      bundler never sees it — there is nothing a stylesheet rule per
                      transport would add over setting it here */}
                  <span
                    className={styles.transport}
                    style={{
                      left: `${progress * 100}%`,
                      backgroundImage: `url(/images/transport/${transport}.svg)`,
                    }}
                  />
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
  if (params.raceId.length !== ID_LENGTH) {
    throw data(null, { status: 404 });
  }

  return null;
};

export { default as ErrorBoundary } from 'components/NotFound/boundary';

const Race = () => {
  const { raceId } = useParams();

  const { id, anonymousToken, socket } = useSelector(({ user, fetch, race }) => ({
    id: user.id,
    anonymousToken: fetch.anonymousToken,
    socket: race.socket,
  }));

  const { typeChar, setCharToType } = useActions();

  return (
    <Track
      raceId={raceId!}
      parentUrl={base}
      // a signed-in racer is known by their user id and everyone else by the token they
      // were handed, which is what the server registers them under either way
      userId={id || anonymousToken}
      // the parent sets the socket before it renders a race, so there is always one here
      socket={socket!}
      typeChar={typeChar}
      setCharToType={setCharToType}
    />
  );
};

export default Race;
