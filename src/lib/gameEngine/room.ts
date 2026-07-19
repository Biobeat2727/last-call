import type { PresenceMessage } from 'ably';
import { ablyClient, playerChannelName, roomChannelName } from '../ably';
import { supabase, type PlayerRow, type RoomRow } from '../supabase';
import { LiarsClub } from './games/liarsClub';
import { ChoppingBlock } from './games/choppingBlock';
import { FinalStand } from './games/finalStand';
import type { EnginePlayer, GameEngine, RoomLike } from './types';

const GAMES: Record<string, new (room: RoomLike, snapshot?: unknown) => GameEngine> = {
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

export function makeCode(): string {
  return Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join('');
}

export async function createRoomRow(): Promise<RoomRow> {
  for (let i = 0; i < 5; i++) {
    const code = makeCode();
    const { data, error } = await supabase.from('rooms').insert({ code }).select().single();
    if (!error) return data as RoomRow;
    if (error.code !== '23505') throw error; // 23505 = unique_violation; anything else, bail
  }
  throw new Error('Could not allocate a room code — try again.');
}

export async function findRoomByCode(code: string): Promise<RoomRow | null> {
  const { data, error } = await supabase.from('rooms').select('*').eq('code', code.toUpperCase()).maybeSingle();
  if (error) throw error;
  return (data as RoomRow | null) ?? null;
}

export async function fetchPlayers(roomId: string): Promise<PlayerRow[]> {
  const { data, error } = await supabase.from('players').select('*').eq('room_id', roomId);
  if (error) throw error;
  return (data as PlayerRow[]) ?? [];
}

/** True if another host session is already present on this room's channel. */
export async function hasActiveHost(roomId: string): Promise<boolean> {
  const channel = ablyClient.channels.get(roomChannelName(roomId));
  const members = await channel.presence.get();
  return members.some((m) => (m.data as { role?: string } | undefined)?.role === 'host');
}

interface GameSnapshot {
  gameId: string;
  data: unknown;
  endsAt: number | null;
  phaseMs: number | null;
}

/**
 * The host's browser tab is the authority for a room — this class is the
 * direct port of the old Node server's in-memory Room, now publishing state
 * over Ably instead of Socket.io and persisting a durable snapshot to
 * Supabase so a host tab reload can resume mid-round.
 */
export class Room implements RoomLike {
  id: string;
  code: string;
  channel: ReturnType<typeof ablyClient.channels.get>;
  players = new Map<string, EnginePlayer>();
  game: GameEngine | null = null;
  timer: ReturnType<typeof setTimeout> | null = null;
  endsAt: number | null = null;
  phaseMs: number | null = null;
  hostSessionId = crypto.randomUUID();

  private _syncPending: ReturnType<typeof setTimeout> | null = null;
  private _persistTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(id: string, code: string) {
    this.id = id;
    this.code = code;
    this.channel = ablyClient.channels.get(roomChannelName(id));
  }

  /** Rehydrate players + an in-progress game from a previous session's persisted snapshot. */
  resumeFromRow(row: RoomRow, playerRows: PlayerRow[]) {
    for (const p of playerRows) {
      this.players.set(p.id, {
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        score: p.score,
        ghost: p.ghost,
        connected: false, // corrected below once we check live Ably presence
      });
    }
    if (row.current_game_id && row.game_snapshot) {
      const snap = row.game_snapshot as GameSnapshot;
      const GameClass = GAMES[row.current_game_id];
      if (GameClass) {
        this.game = new GameClass(this, snap.data);
        this.endsAt = snap.endsAt;
        this.phaseMs = snap.phaseMs;
        if (this.endsAt) {
          const remaining = this.endsAt - Date.now();
          if (remaining > 0) {
            // hostNext() performs exactly the transition the original timer would have on expiry
            this.timer = setTimeout(() => {
              this.timer = null;
              this.game?.hostNext();
              this.sync();
            }, remaining);
          } else {
            this.game.hostNext(); // deadline already passed while the host was away — catch up now
          }
        }
      }
    }
  }

  /** Claim the room: enter presence as host, wire up subscriptions, reconcile who's actually online. */
  async start() {
    await this.channel.presence.enter({ role: 'host', hostSessionId: this.hostSessionId });

    this.channel.presence.subscribe(['enter', 'update'], (member) => this.handlePresenceJoin(member));
    this.channel.presence.subscribe('leave', (member) => this.handlePresenceLeave(member));
    this.channel.subscribe('player_action', (msg) => {
      const { playerId, ...action } = (msg.data ?? {}) as { playerId?: string } & Record<string, unknown>;
      const player = playerId ? this.players.get(playerId) : undefined;
      if (player) this.playerAction(player, action);
    });

    ablyClient.connection.on('connected', () => {
      // Re-announce on reconnect so already-open screen/player tabs know the host is back.
      this.channel.presence.enter({ role: 'host', hostSessionId: this.hostSessionId }).catch(() => {});
    });

    // Reconcile connected status against who's actually present right now
    // (covers players who joined/reconnected while this host tab wasn't up).
    const members = await this.channel.presence.get();
    for (const m of members) {
      const data = m.data as { role?: string; playerId?: string; name?: string } | undefined;
      if (data?.role === 'player' && data.playerId) {
        const existing = this.players.get(data.playerId);
        if (existing) existing.connected = true;
        else this.addPlayer(data.name ?? '?', data.playerId);
      }
    }

    this.sync();
  }

  leave() {
    this.clearTimer();
    this.channel.presence.leave().catch(() => {});
    this.channel.unsubscribe();
    this.channel.presence.unsubscribe();
  }

  private handlePresenceJoin(member: PresenceMessage) {
    const data = member.data as { role?: string; playerId?: string; name?: string } | undefined;
    if (data?.role === 'player' && data.playerId) {
      this.addPlayer(data.name ?? '?', data.playerId);
    }
    this.syncSoon();
  }

  private handlePresenceLeave(member: PresenceMessage) {
    const data = member.data as { role?: string; playerId?: string } | undefined;
    if (data?.role === 'player' && data.playerId) {
      const p = this.players.get(data.playerId);
      if (p) {
        p.connected = false;
        this.sync();
      }
    }
  }

  addPlayer(name: string, playerId: string): EnginePlayer | null {
    let player = this.players.get(playerId);
    if (player) {
      player.connected = true;
    } else {
      const clean = String(name || '').trim().slice(0, 14);
      if (!clean) return null;
      player = {
        id: playerId,
        name: clean,
        avatar: AVATARS[this.players.size % AVATARS.length],
        score: 0,
        ghost: false,
        connected: true,
      };
      this.players.set(playerId, player);
    }
    return player;
  }

  activePlayers(): EnginePlayer[] {
    return [...this.players.values()].filter((p) => p.connected);
  }

  toast(player: EnginePlayer, message: string) {
    ablyClient.channels
      .get(playerChannelName(this.id, player.id))
      .publish('toast', message)
      .catch((err) => console.error('[room] toast publish failed', err));
  }

  setTimer(ms: number, cb: () => void) {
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

  startGame(gameId: string) {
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

  hostAction(type: string, payload: Record<string, unknown>) {
    switch (type) {
      case 'start_game':
        return this.startGame(payload.gameId as string);
      case 'next':
        return this.game?.hostNext();
      case 'skip':
        return this.game?.hostSkip();
      case 'end_game':
        return this.endGame();
      case 'adjust_score': {
        const p = this.players.get(payload.playerId as string);
        const delta = payload.delta as number;
        if (p && Number.isFinite(delta)) {
          p.score += Math.trunc(delta);
          this.sync();
        }
        return;
      }
      case 'remove_player': {
        const p = this.players.get(payload.playerId as string);
        if (p) {
          this.players.delete(p.id);
          supabase.from('players').delete().eq('id', p.id).then(undefined, () => {});
          this.sync();
        }
        return;
      }
    }
  }

  playerAction(player: EnginePlayer, action: Record<string, unknown>) {
    this.game?.playerAction(player, action);
  }

  publicState() {
    return {
      code: this.code,
      phase: this.game ? ('game' as const) : ('lobby' as const),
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
    const pub = this.publicState();
    this.channel.publish('room:public', pub).catch((err) => console.error('[room] publish room:public failed', err));
    for (const p of this.players.values()) {
      if (!p.connected) continue;
      const priv = (this.game ? this.game.privateData(p) : {}) as Record<string, unknown>;
      ablyClient.channels
        .get(playerChannelName(this.id, p.id))
        .publish('player:private', { playerId: p.id, ...priv })
        .catch((err) => console.error('[room] publish player:private failed', err));
    }
    this.persist();
  }

  // Throttled sync for high-frequency updates (tap minigame)
  syncSoon() {
    if (this._syncPending) return;
    this._syncPending = setTimeout(() => {
      this._syncPending = null;
      this.sync();
    }, 250);
  }

  // Throttled Supabase snapshot — durability layer, not the realtime path (that's Ably, above).
  private persist() {
    if (this._persistTimer) return;
    this._persistTimer = setTimeout(() => {
      this._persistTimer = null;
      void this.doPersist();
    }, 1500);
  }

  private async doPersist() {
    try {
      const snapshot: GameSnapshot | null = this.game
        ? { gameId: this.game.id, data: this.game.snapshot(), endsAt: this.endsAt, phaseMs: this.phaseMs }
        : null;
      await supabase
        .from('rooms')
        .update({
          phase: this.game ? 'game' : 'lobby',
          current_game_id: this.game ? this.game.id : null,
          game_snapshot: snapshot,
        })
        .eq('id', this.id);

      const players = [...this.players.values()];
      if (players.length > 0) {
        await supabase.from('players').upsert(
          players.map((p) => ({
            id: p.id,
            room_id: this.id,
            name: p.name,
            avatar: p.avatar,
            score: p.score,
            ghost: p.ghost,
            connected: p.connected,
          })),
          { onConflict: 'id' }
        );
      }
    } catch (err) {
      console.error('[room] persist failed', err);
    }
  }
}
