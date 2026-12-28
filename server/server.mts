// the outer express app and the http server under it. `app` only holds the static assets and then
// delegates to app.mts; `server` is what the hmr websocket and socket.io attach to, which is why it
// cannot live on vite's side

import http from 'node:http';

import express from 'express';

const app = express();
const server = http.createServer(app);

export { app, server };
