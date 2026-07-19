import { io, Socket } from 'socket.io-client';

// Same-origin: Vite proxies /socket.io to the game server in dev,
// and in production the server serves the client itself.
export const socket: Socket = io({ transports: ['websocket', 'polling'] });
