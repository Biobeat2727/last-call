# LAST CALL 🍺

A Jackbox-style party game hub built for bars with a live host on a microphone.
Neon dive bar on the outside; three games with their own personalities inside.

## The three views

| Route | Who | What |
| --- | --- | --- |
| `/screen` | The bar's TVs | Room code marquee, game boards, leaderboards, timers |
| `/host` | The person with the mic | Start games, advance phases, skip questions, banter points |
| `/play` | Everyone's phones | Join with code + name; controller morphs per game phase |

## The three games

- **The Liar's Club** (speakeasy) — a fact with a blank. Everyone writes a lie (45s), then votes on the truth. +1000 for finding the truth, +500 per player your lie fools.
- **The Chopping Block** (butcher shop) — tough multiple choice. Wrong answers land on the Block and tap for their lives for 15 seconds. Bottom half of the Block loses 1000 points and turns into a 👻.
- **The Final Stand** (glitch) — rapid-fire true/false. Bottom half of the leaderboard gets one Sabotage: pick a leader and their phone flips upside down with drifting buttons for the current question.

## Architecture

A pure static Vite/React SPA — no backend, no server process, deploys straight to Vercel. There is no build-time distinction between "dev" and "prod" data paths:

- **Ably** is the realtime wire (replacing an earlier Socket.io server that couldn't survive Vercel's serverless model). One channel per room (`room:{roomId}`) for public state and player actions, plus a private channel per player (`room:{roomId}:p:{playerId}`) so one player's in-progress answer is never visible to another player's browser.
- **The host's browser tab is the authority.** All game logic (`src/lib/gameEngine/`) runs client-side in whoever has `/host` open — it's a direct port of what used to be server code. The host publishes state to Ably; every other view (screen, players) just subscribes and renders.
- **Supabase Postgres** is the durability layer, written by the host tab via the anon key. Not on Ably's hot path — it's throttled and exists so a host tab reload can resume mid-round (`game_snapshot` jsonb) instead of losing the room.
- No auth system. The room code is obscurity-based access, not real access control — same trust model as a friendly bar night deserves, not an adversarial one.

## Run it

1. Create a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql) in its SQL editor.
2. Create an Ably app and grab its API key.
3. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_ABLY_KEY`.
4. `npm install && npm run dev` — open `/host` on the host laptop, `/screen` on the TV, `/play` on phones.

Phones on the same wifi can reach the dev server via your machine's LAN IP (Vite prints it), e.g. `http://192.168.1.20:5173/play`. If any env var is missing, the landing page (`/`) tells you exactly what's not set instead of a blank screen.

### Deploy

Push to Vercel (or any static host) with the same three env vars set in the project settings — `npm run build` produces a plain `dist/`, and [`vercel.json`](vercel.json) has the SPA rewrite so client-side routes don't 404 on refresh.

## Notable design choices / accepted limitations

- **No server-side validation of any action or timer deadline.** The host's browser is fully trusted, matching the sibling trivia app's own accepted model for a live-hosted event — not something a stranger with a phone is expected to attack.
- **Split-brain protection is soft.** Claiming a room checks Ably presence for another active host session and asks before taking over; it's a confirm dialog, not a hard lock.
- **Phase timers survive a host tab reload** via the persisted `game_snapshot`, but a backgrounded/locked host tab can have its timers throttled by the browser — a Wake Lock is requested while a room is open to help with this. Keep the host device plugged in and unlocked during play.
- **Player action durability is out of scope.** A player's in-progress lie/vote/tap only lives in the host's live memory; it isn't separately persisted. Reloading a player's own phone mid-round doesn't lose anything as long as the host tab hasn't also reloaded.

## Host cheat sheet

Every phase shows a hint on the dashboard. General loop: read the thing on the TV out loud → **NEXT PHASE** → roast the losers → repeat. **Skip question** abandons a broken question; **±points** buttons are for bribery and vengeance.
