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

## Run it

```bash
npm install
npm run dev
```

- Client (Vite): http://localhost:5173 — open `/host` on the host laptop, `/screen` on the TV, `/play` on phones.
- Server (Socket.io): http://localhost:3001 (the client proxies to it automatically).
- Phones on the same network can reach the Vite dev server via your machine's LAN IP (Vite prints it), e.g. `http://192.168.1.20:5173/play`.

### Bar mode (single process)

```bash
npm run build
npm start
```

Serves the built client and the game server together on port 3001.

## Architecture notes

- **Server-authoritative state**: all game logic lives in `server/src/games/*`. Clients only render state and send intents.
- **Two broadcasts per sync**: `room:public` (same for everyone — screen, host, players) and `player:private` (per-phone view: your lie, your answer, your sabotage button).
- **Timers are server-side**: the server broadcasts `endsAt` + `phaseMs`; clients render countdowns against the server clock offset. Phase auto-advances on expiry; the host can always advance early.
- **Reconnects**: players/host/screen stash their identity locally and re-claim their seat on reconnect.
- **Content packs**: questions live in `server/src/content/*.json` — edit freely, same shapes.

## Host cheat sheet

Every phase shows a hint on the dashboard. General loop: read the thing on the TV out loud → **NEXT PHASE** → roast the losers → repeat. **Skip question** abandons a broken question; **±points** buttons are for bribery and vengeance.
