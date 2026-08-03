import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import _ from 'lodash';

import { useActions, useSelector } from 'store/react';
import { Redirect } from 'blocks/serverResponse';
import Loader from 'blocks/Loader';
import Tabs from './Tabs';
import Race from './Race';

import styles from './races.module.scss';

const base = '/race';

// v5 matched this as `race-:raceId(.{16})`. v6 dropped both halves of that — pattern
// params, and a param sharing a segment with static text — and a plain `:raceId`
// route would outrank the tabs and swallow /race/quick-start. Reading the id off the
// pathname keeps the old shape of the url and leaves the routing below a plain choice
const matchRaceId = (pathname: string): string | null => (
  _.get(pathname.match(/^\/race\/race-(.{16})$/), 1, null)
);

const Block = () => {
  const { socket, activeRace } = useSelector(({ race }) => ({
    socket: race.socket,
    activeRace: race.active,
  }));

  const { setRace, setSocket } = useActions();

  const { pathname } = useLocation();
  const socketRef = useRef<Socket>(null);

  useEffect(() => {
    if (socket) {
      // the ack carries the race id, and nothing at all when the server knows of none —
      // which its json encoding turns into the null the loading check below looks for
      socket.emit('get active race', (id: string | null) => setRace(id));

      return;
    }

    const getData = () => {
      setSocket(socketRef.current!);

      socketRef.current!.emit('get active race', (id: string | null) => {
        setRace(id);
      });
    };

    // this used to refresh the access token and reconnect when the socket answered
    // 'Token expired'. there is no pair to refresh any more: better-auth renews its own
    // session cookie, and the handshake reads that, so reconnecting is the whole recovery
    socketRef.current = io('/races')
      .on('error', (error: string) => {
        if (error === 'Session expired') {
          socketRef.current = io('/races').on('registered', getData);
        }
      })
      .on('registered', getData);
    // this was componentDidMount and carried no dependencies either; re-running it
    // would open a second socket
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (_.isUndefined(activeRace)) {
    return <Loader className={styles.loader} size="30" />;
  }

  const raceId = matchRaceId(pathname);

  if (activeRace) {
    return raceId === activeRace
      ? <Race raceId={raceId} parentUrl={base} />
      : <Redirect to={`${base}/race-${activeRace}`} />;
  }

  // null means the server knows of no race for this user, so the tabs are reachable;
  // undefined is still loading and was handled above
  return raceId
    ? <Race raceId={raceId} parentUrl={base} />
    : <Tabs />;
};

export default Block;
