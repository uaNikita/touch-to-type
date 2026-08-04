// the outer express app and the http server under it, both owned by the bootstrap. `app` here
// only holds the static assets and then delegates to the one in app.mts; `server` is what the
// hmr websocket and socket.io attach to, which is why it cannot live on vite's side of the split.

import http from 'node:http';

import express from 'express';

const app = express();
const server = http.createServer(app);

export { app, server };
