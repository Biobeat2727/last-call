export interface EnginePlayer {
  id: string;
  name: string;
  avatar: string;
  score: number;
  ghost: boolean;
  connected: boolean;
}

/** The slice of Room that game classes depend on — kept as an interface to avoid a circular import with room.ts. */
export interface RoomLike {
  players: Map<string, EnginePlayer>;
  activePlayers(): EnginePlayer[];
  toast(player: EnginePlayer, message: string): void;
  setTimer(ms: number, cb: () => void): void;
  clearTimer(): void;
  sync(): void;
  syncSoon(): void;
  endGame(): void;
}

export interface GameEngine {
  id: string;
  name: string;
  phase: string;
  begin(): void;
  hostNext(): void;
  hostSkip(): void;
  playerAction(player: EnginePlayer, action: Record<string, unknown>): void;
  publicData(): unknown;
  privateData(player: EnginePlayer): unknown;
  snapshot(): unknown;
}
