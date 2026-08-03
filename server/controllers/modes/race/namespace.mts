import { Server } from 'socket.io';

import { server } from '../../../server.mts';

// the namespace lives in its own module because both socket.mts and Race need it —
// Race to broadcast to a room, socket.mts to accept connections — and socket.mts
// already imports Race
const io = new Server(server);

export default io.of('/races');
