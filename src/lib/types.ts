export type GameId = 'liars-club' | 'chopping-block' | 'final-stand';

export interface PlayerPub {
  id: string;
  name: string;
  avatar: string;
  score: number;
  ghost: boolean;
  connected: boolean;
}

export interface GamePub {
  id: GameId;
  name: string;
  phase: string;
  // Per-game payload; shape depends on game + phase (see gameEngine's publicData()).
  data: any;
}

export interface RoomPub {
  code: string;
  phase: 'lobby' | 'game';
  now: number;
  endsAt: number | null;
  phaseMs: number | null;
  players: PlayerPub[];
  game: GamePub | null;
}

// Per-player payload; shape depends on game + phase (see gameEngine's privateData()).
export type PrivateState = { playerId: string } & Record<string, any>;

export const GAME_META: Record<GameId, { title: string; tagline: string; accent: string }> = {
  'liars-club': {
    title: "The Liar's Club",
    tagline: 'Bluff the bar. Sniff out the truth.',
    accent: '#D9A441',
  },
  'chopping-block': {
    title: 'The Chopping Block',
    tagline: 'Miss a question, fight for your life.',
    accent: '#FFC53D',
  },
  'final-stand': {
    title: 'The Final Stand',
    tagline: 'Rapid fire. Sabotage the leaders.',
    accent: '#FF2BD1',
  },
};
