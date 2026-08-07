import { useEffect, useRef } from 'react';
import { Navigate, Outlet, useParams } from 'react-router';
import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import _ from 'lodash';

import { copy, pageMeta } from 'constants/meta';
import { useActions, useSelector } from 'store/react';
import Loader from 'components/Loader';

import type { Route } from './+types/index';

import styles from './races.module.scss';

const base = '/race';

// the whole mode, tabs and race alike, sits under this — the socket is what decides which of
// them a visitor may see, and it has to be open before either can render
export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.race);

const Block = () => {
  const { socket, activeRace } = useSelector(({ race }) => ({
    socket: race.socket,
    activeRace: race.active,
  }));

  const { setRace, setSocket } = useActions();

  const { raceId } = useParams();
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

  // already racing, and looking at something else — the tabs are not reachable until it ends
  if (activeRace && raceId !== activeRace) {
    return <Navigate to={`${base}/${activeRace}`} replace />;
  }

  return <Outlet />;
};

export default Block;
