import { randomUUID } from 'crypto';
import { LiarsClub } from './games/liarsClub.js';
import { ChoppingBlock } from './games/choppingBlock.js';
import { FinalStand } from './games/finalStand.js';

const GAMES = {
  'liars-club': LiarsClub,
  'chopping-block': ChoppingBlock,
  'final-stand': FinalStand,
};

// 4-letter codes, ambiguous letters excluded
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const AVATARS = [
  '🍺', '🎱', '🃏', '🥃', '🍸', '🎯', '🪩', '🌵', '🍒', '👾', '⚡', '💀',
  '🐙', '🦉', '🍹', '🎲', '🔥', '🛸', '🥨', '🍋', '🐍', '🦴', '🫒', '🌭',
];

export class RoomManager {
  constructor(io) {
    this.io = io;
    this.rooms = new Map();
  }

  makeCode() {
    let code;
    do {
      code = Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join('');
    } while (this.rooms.has(code));
    return code;
  }

  handleConnection(socket) {
    const roomOf = () => this.rooms.get(socket.data.code);

    socket.on('host:create', (ack) => {
      const code = this.makeCode();
      const room = new Room(this.io, code);
      this.rooms.set(code, room);
      room.attach(socket, 'host');
      ack?.({ ok: true, code });
      room.sync();
    });

    socket.on('host:join', ({ code } = {}, ack) => {
      const room = this.rooms.get(String(code || '').toUpperCase());
      if (!room) return ack?.({ ok: false, error: 'No room with that code.' });
      room.attach(socket, 'host');
      ack?.({ ok: true, code: room.code });
      room.sync();
    });

    socket.on('screen:join', ({ code } = {}, ack) => {
      const room = this.rooms.get(String(code || '').toUpperCase());
      if (!room) return ack?.({ ok: false, error: 'No room with that code.' });
      room.attach(socket, 'screen');
      ack?.({ ok: true, code: room.code });
      room.sync();
    });

    socket.on('player:join', ({ code, name, playerId } = {}, ack) => {
      const room = this.rooms.get(String(code || '').toUpperCase());
      if (!room) return ack?.({ ok: false, error: 'No room with that code. Check the TV.' });
      const player = room.addPlayer(socket, name, playerId);
      if (!player) return ack?.({ ok: false, error: 'Pick a name first.' });
      ack?.({ ok: true, code: room.code, playerId: player.id, name: player.name });
      room.sync();
    });

    socket.on('host:action', ({ type, payload } = {}) => {
      if (socket.data.role !== 'host') return;
      roomOf()?.hostAction(type, payload || {});
    });

    socket.on('player:action', (action = {}) => {
      const room = roomOf();
      const player = room?.players.get(socket.data.playerId);
      if (room && player) room.playerAction(player, action);
    });

    socket.on('disconnect', () => {
      const room = roomOf();
      if (!room) return;
      const player = room.players.get(socket.data.playerId);
      if (player && player.socketId === socket.id) {
        player.connected = false;
        room.sync();
      }
    });
  }
}

export class Room {
  constructor(io, code) {
    this.io = io;
    this.code = code;
    this.players = new Map();
    this.game = null;
    this.timer = null;
    this.endsAt = null;
    this.phaseMs = null;
    this._syncPending = null;
  }

  get channel() {
    return `room:${this.code}`;
  }

  attach(socket, role) {
    socket.join(this.channel);
    socket.data.role = role;
    socket.data.code = this.code;
  }

  addPlayer(socket, name, playerId) {
    let player = playerId ? this.players.get(playerId) : null;
    if (player) {
      player.connected = true;
      player.socketId = socket.id;
    } else {
      const clean = String(name || '').trim().slice(0, 14);
      if (!clean) return null;
      player = {
        id: randomUUID().slice(0, 8),
        name: clean,
        avatar: AVATARS[this.players.size % AVATARS.length],
        score: 0,
        ghost: false,
        connected: true,
        socketId: socket.id,
      };
      this.players.set(player.id, player);
    }
    this.attach(socket, 'player');
    socket.data.playerId = player.id;
    return player;
  }

  activePlayers() {
    return [...this.players.values()].filter((p) => p.connected);
  }

  toast(player, message) {
    this.io.to(player.socketId).emit('toast', message);
  }

  setTimer(ms, cb) {
    this.clearTimer();
    this.phaseMs = ms;
    this.endsAt = Date.now() + ms;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.endsAt = null;
      this.phaseMs = null;
      cb();
    }, ms);
  }

  clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.endsAt = null;
    this.phaseMs = null;
  }

  startGame(gameId) {
    const GameClass = GAMES[gameId];
    if (!GameClass || this.game) return;
    this.game = new GameClass(this);
    this.game.begin();
    this.sync();
  }

  endGame() {
    this.clearTimer();
    this.game = null;
    for (const p of this.players.values()) p.ghost = false;
    this.sync();
  }

  hostAction(type, payload) {
    switch (type) {
      case 'start_game':
        return this.startGame(payload.gameId);
      case 'next':
        return this.game?.hostNext();
      case 'skip':
        return this.game?.hostSkip();
      case 'end_game':
        return this.endGame();
      case 'adjust_score': {
        const p = this.players.get(payload.playerId);
        if (p && Number.isFinite(payload.delta)) {
          p.score += Math.trunc(payload.delta);
          this.sync();
        }
        return;
      }
      case 'remove_player': {
        const p = this.players.get(payload.playerId);
        if (p) {
          this.players.delete(p.id);
          this.sync();
        }
        return;
      }
    }
  }

  playerAction(player, action) {
    this.game?.playerAction(player, action);
  }

  publicState() {
    return {
      code: this.code,
      phase: this.game ? 'game' : 'lobby',
      now: Date.now(),
      endsAt: this.endsAt,
      phaseMs: this.phaseMs,
      players: [...this.players.values()]
        .map(({ id, name, avatar, score, ghost, connected }) => ({ id, name, avatar, score, ghost, connected }))
        .sort((a, b) => b.score - a.score),
      game: this.game
        ? { id: this.game.id, name: this.game.name, phase: this.game.phase, data: this.game.publicData() }
        : null,
    };
  }

  sync() {
    this.io.to(this.channel).emit('room:public', this.publicState());
    for (const p of this.players.values()) {
      if (!p.connected) continue;
      const priv = this.game ? this.game.privateData(p) : {};
      this.io.to(p.socketId).emit('player:private', { playerId: p.id, ...priv });
    }
  }

  // Throttled sync for high-frequency updates (tap minigame)
  syncSoon() {
    if (this._syncPending) return;
    this._syncPending = setTimeout(() => {
      this._syncPending = null;
      this.sync();
    }, 250);
  }
}
