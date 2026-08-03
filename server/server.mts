import http from 'node:http';

import express from 'express';

const app = express();
const server = http.createServer(app);

export { app, server };
