import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { RoomManager } from './rooms.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const http = createServer(app);
const io = new Server(http, { cors: { origin: true } });

// Serve the built client if it exists (production / bar mode: one process, one port)
const clientDist = path.resolve(here, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
} else {
  app.get('/', (_req, res) =>
    res.send('LAST CALL server is running. In dev, open the Vite client (default http://localhost:5173).')
  );
}

const rooms = new RoomManager(io);
io.on('connection', (socket) => rooms.handleConnection(socket));

const PORT = process.env.GAME_PORT || 3001;
http.listen(PORT, () => console.log(`LAST CALL server pouring on http://localhost:${PORT}`));
