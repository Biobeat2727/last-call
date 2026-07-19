import Ably from 'ably';

export const isAblyConfigured = Boolean(import.meta.env.VITE_ABLY_KEY);

// Ably's constructor throws synchronously without a validly-formatted key, which would
// crash the whole module graph before React mounts if the env var isn't set yet. Fall
// back to a placeholder so the app boots; it just never connects until a real key is set.
export const ablyClient = new Ably.Realtime({
  key: import.meta.env.VITE_ABLY_KEY || 'placeholder.key:placeholder',
  clientId: crypto.randomUUID(),
});

export const roomChannelName = (roomId: string) => `room:${roomId}`;
export const playerChannelName = (roomId: string, playerId: string) => `room:${roomId}:p:${playerId}`;

/** A player sends an action (lie, vote, tap, answer, sabotage) — the host's live Room engine picks it up. */
export function publishPlayerAction(roomId: string, playerId: string, action: Record<string, unknown>) {
  ablyClient.channels
    .get(roomChannelName(roomId))
    .publish('player_action', { playerId, ...action })
    .catch((err) => console.error('[player] action publish failed', err));
}
