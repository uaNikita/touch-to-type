import { Component } from 'react';
import { Link } from 'react-router-dom';
import _ from 'lodash';

import { useActions, useSelector } from 'ReduxUtils/react';
import { closestEl } from 'Utils';

import Loader from 'Blocks/Loader/component';

import Keypad from '../../Keypad/component';

import styles from './race.module.scss';

// the race below is driven by the socket rather than by the store — status, text and the
// other racers all arrive on a `move` event, and the handlers have to read the text as it
// stands at the keystroke — so it stays a class. `Track` renders it
class Track extends Component {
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

    const forServer = typed.slice(this.sentText.length, typed.length);

    this.sentText += forServer;

    socket.emit('type', forServer, error => {
      // eslint-disable-next-line no-console
      console.error('error', error);
    });
  }, 300, { leading: false });

  state = {
    status: null,
    error: null,
    typed: null,
    rest: null,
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
      .emit('get race', raceId, (res => {
        if (_.isString(res)) {
          this.setState({
            error: res,
          });
        }
        else {
          if (res.status === 'ongoing') {
            const { progress } = _.find(res.users, {
              id: userId,
            });

            if (progress !== 1) {
              this.addListeners();
            }
          }

          this.setState(res);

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

    this.removeListeners();
  };

  keyPressHandler = e => {
    if (!closestEl(e.target, '.drop-down')) {
      this.typeChar(e.key);

      // stop scrolling on space
      if (e.key === ' ') {
        e.preventDefault();
      }
    }
  };

  addListeners = () => {
    document.addEventListener('keypress', this.keyPressHandler);
  };

  removeListeners = () => {
    document.removeEventListener('keypress', this.keyPressHandler);
  };

  handleMove = obj => {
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
      && rest[0]) {
      setCharToType(rest[0]);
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

  typeChar = char => {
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

    if (rest[0] === char) {
      const newStrings = {
        typed: typed + rest[0],
        rest: rest.substring(1),
      };

      this.setState(newStrings);

      let charToType = null;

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

  start = () => {
    this.addListeners();
  };

  end = () => {
    this.removeListeners();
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

          <p className={styles.text}>
            <span className={styles.typed}>{typed}</span>
            {status === 'ongoing' && <span className="cursor" />}
            <span>{rest}</span>
          </p>

          {/* Keypad takes no props, so the spacing this page wants goes around it */}
          <div className={styles.keypad}>
            <Keypad />
          </div>

          {users.map(({ id, progress, transport }) => (
            <p key={id} className={styles.user}>
              <span className={styles.name}>{id}</span>
              <span className={styles.road}>
                <span className={styles.track}>
                  <span className="place">1</span>
                  <span className="time">00:18:12</span>
                  <span className="speed">158 chars/min</span>
                  {/* the icon is one of the 30 names in server/utils/transports.js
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

const Race = ({ raceId, parentUrl }) => {
  const { id, anonymousToken, socket } = useSelector(({ user, fetch, race }) => ({
    id: user.id,
    anonymousToken: fetch.anonymousToken,
    socket: race.socket,
  }));

  const { typeChar, setCharToType } = useActions();

  return (
    <Track
      raceId={raceId}
      parentUrl={parentUrl}
      // a signed-in racer is known by their user id and everyone else by the token they
      // were handed, which is what the server registers them under either way
      userId={id || anonymousToken}
      socket={socket}
      typeChar={typeChar}
      setCharToType={setCharToType}
    />
  );
};

export default Race;
