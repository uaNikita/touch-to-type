import { Server } from 'socket.io';

import { server } from '../../../server.mts';

// a module of its own because both socket.mts and Race need it, and socket.mts already imports Race
const io = new Server(server);

export default io.of('/races');
