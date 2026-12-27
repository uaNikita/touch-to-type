import { useEffect, useState } from 'react';
import { Outlet } from 'react-router';
import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import * as _ from 'lodash-es';

import { pageMeta } from 'constants/meta';
import { useRaceActions, useSelector } from 'store/react';

import Pending from './Pending';
import Refused from './Refused';

import type { Route } from './+types/layout';

// the whole mode sits under this — the socket has to be open before anything below it can
// render, and whether the visitor is already in a race is the first thing it asks
export const meta = (args: Route.MetaArgs) => pageMeta(args, 'race');

const RaceLayout = () => {
  const activeRace = useSelector(({ race }) => race.active);

  const {
    setRace, resumeRace, setSocket, setStopped, clearState,
  } = useRaceActions();

  // why the server would not take the connection, and how many times the visitor has asked since:
  // the count is what opens another one
  const [refusal, setRefusal] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const retry = () => {
    setRefusal(null);
    setAttempt(attempt + 1);
  };

  // the connection lives exactly as long as the mode is on screen, and closing it is the
  // point: a socket kept open after the visitor navigated away leaves the server holding
  // them as a racer in a lobby they have left, so the room starts without them and the whole
  // field waits out the finish deadline for somebody who is reading /practice. `disconnect`
  // is what makes `dropRacer` fire, and clearing the slice puts `active` back to undefined —
  // "not asked yet" — which is what the next mount has to see
  useEffect(() => {
    // the ack carries the race id, or null when the server knows of none — and the race it
    // names may be one that has already finished, which is how a reload finds its way back to a
    // result. what to do with either is the page's, and both are the same thing to draw: the
    // race, in whatever state `get race` reports it.
    //
    // `?? null` because an ack is only as good as the server that sent it, and the difference
    // between null and undefined is the difference between "no race" and the loader below
    //
    // this runs again whenever a lost connection comes back, and then "no race" is no news — see
    // `resumeRace`. unless the race stopped without them, and then there is a new one to ask for
    const registered = (target: Socket) => {
      setSocket(target);

      target.emit('get active race', (id?: string | null, stopped?: boolean) => {
        if (stopped) {
          setStopped(true);

          setRace(null);

          return;
        }

        resumeRace(id ?? null);
      });
    };

    // the handshake reads better-auth's session cookie, or the anonymous id beside it, and
    // refuses a visitor carrying neither. reconnecting is the whole of the recovery — the
    // session may have been renewed since — and the refused socket has to be closed rather than
    // dropped on the floor, or each failure leaves a live one behind with its own handler still
    // able to open the next.
    //
    // **and it is tried once.** a browser that stores no cookie at all is refused every time,
    // and a handler that answered by opening another socket was a loop with nothing between its
    // turns: it reconnected as fast as the server could say no. past that the visitor is told,
    // since a refused connection says nothing more and the loader would stand there for good
    let socket = io('/races');
    let retried = false;

    const onError = (error: string) => {
      if (error !== 'Session expired' || retried) {
        setRefusal(error);

        return;
      }

      retried = true;

      socket.disconnect();

      socket = io('/races').on('error', onError).on('registered', () => registered(socket));
    };

    socket.on('error', onError).on('registered', () => registered(socket));

    return () => {
      socket.disconnect();

      clearState();
    };
  }, [setRace, resumeRace, setSocket, setStopped, clearState, attempt]);

  if (refusal) {
    return <Refused refusal={refusal} onRetry={retry} />;
  }

  // undefined is "not asked yet", where null is "no race" — the page below has to tell them
  // apart, since one of them means ask for one
  if (_.isUndefined(activeRace)) {
    return <Pending />;
  }

  // no redirect: the race has no url of its own, and /race renders whichever race they are in
  return <Outlet />;
};

export default RaceLayout;
