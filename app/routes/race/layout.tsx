import { useEffect, useRef } from 'react';
import { Outlet } from 'react-router';
import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import _ from 'lodash';

import { copy, pageMeta } from 'constants/meta';
import { useRaceActions, useSelector } from 'store/react';
import Loader from 'components/Loader';

import type { Route } from './+types/index';

import styles from './races.module.scss';

// the whole mode sits under this — the socket has to be open before anything below it can
// render, and whether the visitor is already in a race is the first thing it asks
export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.race);

const Block = () => {
  const { socket, activeRace } = useSelector(({ race }) => ({
    socket: race.socket,
    activeRace: race.active,
  }));

  const { setRace, setSocket } = useRaceActions();

  const socketRef = useRef<Socket>(null);

  useEffect(() => {
    // the ack carries the race id, or null when the server knows of none. `?? null` because
    // an ack is only as good as the server that sent it, and the difference between null and
    // undefined is the difference between "no race" and the loader below
    const askForActiveRace = (target: Socket) => {
      target.emit('get active race', (id?: string | null) => setRace(id ?? null));
    };

    if (socket) {
      askForActiveRace(socket);

      return;
    }

    const getData = () => {
      setSocket(socketRef.current!);

      askForActiveRace(socketRef.current!);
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

  // undefined is "not asked yet", where null is "no race" — the page below has to tell them
  // apart, since one of them means ask for one
  if (_.isUndefined(activeRace)) {
    return <Loader className={styles.loader} size="30" />;
  }

  // there used to be a `<Navigate>` here, sending anybody with a race back to its own url from
  // anywhere else in the mode. the race has no url of its own any more, so there is nothing to
  // send them to: /race renders whichever race they are in
  return <Outlet />;
};

export default Block;
