import { createContext, useContext } from 'react';
import { Navigate } from 'react-router-dom';

// the two fields server/index.js reads back off the object after renderToString
export type ServerResponse = {
  statusCode?: number;
  url?: string;
};

// react-router 5 hung a mutable object off StaticRouter, and that was how both a 404
// raised deep in the tree and a redirect taken during SSR got back out to the express
// response. v7 has no equivalent, so the channel is ours now: the server puts an
// object in here and reads it after renderToString, while the browser gets null and
// the same two components fall back to ordinary client-side behaviour.
export const ServerResponseContext = createContext<ServerResponse | null>(null);

const useServerResponse = () => useContext(ServerResponseContext);

// renderToString is synchronous and there is no moment between rendering the tree and
// sending the response, so writing during render is the mechanism here rather than an
// accident — exactly what the v5 staticContext did. Nothing reads this object during
// the render, so there is no torn state for the compiler to protect us from, and the
// object never exists at all in the browser.
const report = (response: ServerResponse, patch: ServerResponse) => Object.assign(response, patch);

export const Status = ({ code }: { code: number }) => {
  const response = useServerResponse();

  if (response) {
    report(response, { statusCode: code });
  }

  return null;
};

export const Redirect = ({ to }: { to: string }) => {
  const response = useServerResponse();

  if (response) {
    report(response, { url: to });

    return null;
  }

  // v5's Redirect replaced the entry rather than pushing one, so back still works
  return <Navigate to={to} replace />;
};
