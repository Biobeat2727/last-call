import { createClient } from '@supabase/supabase-js';

export const isSupabaseConfigured = Boolean(
  import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY
);

// createClient() throws synchronously on an empty URL, which would crash the whole
// module graph (and every route) before React even mounts if env vars aren't set yet.
// Fall back to a placeholder so the app boots; real calls just fail with a normal,
// catchable network error instead — surfaced by the existing error handling in each route.
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL || 'https://missing-config.supabase.co',
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'missing-anon-key'
);

export interface RoomRow {
  id: string;
  code: string;
  phase: 'lobby' | 'game';
  current_game_id: string | null;
  host_session_id: string | null;
  host_claimed_at: string | null;
  game_snapshot: unknown | null;
  created_at: string;
  updated_at: string;
}

export interface PlayerRow {
  id: string;
  room_id: string;
  name: string;
  avatar: string;
  score: number;
  ghost: boolean;
  connected: boolean;
}
