const { Server } = require('socket.io');

const { server } = require('../../../server');

// the namespace lives in its own module because both socket.js and Race need it —
// Race to broadcast to a room, socket.js to accept connections — and socket.js
// already requires Race
const io = new Server(server);

module.exports = io.of('/races');
