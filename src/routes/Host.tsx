import { useEffect, useRef, useState } from 'react';
import { Room, createRoomRow, findRoomByCode, fetchPlayers, hasActiveHost } from '../lib/gameEngine/room';
import { useRoom } from '../lib/useRoom';
import { useWakeLock } from '../lib/useWakeLock';
import { NeonSign } from '../components/NeonSign';
import { ConnectionBanner } from '../components/ConnectionBanner';
import { GAME_META, type GameId } from '../lib/types';

const STORE_KEY = 'lastcall:host';

const PHASE_HINTS: Record<string, string> = {
  prompt: 'Read the fact out loud. Milk it. Then open the lying.',
  writing: 'Players are typing lies (45s). Advance early if everyone is in.',
  voting: 'Read every option out loud with a straight face. Then close the vote.',
  reveal: 'Walk the reveal on the TV. Roast whoever got fooled.',
  question: 'Question is live. Timer runs itself — advance to cut it short.',
  results: 'Wrong answers just hit the block. Advance to start the tap fight.',
  minigame: '15 seconds of tapping. Commentate like a horse race.',
  judgment: 'The chopped are ghosts. Offer condolences, or don’t.',
  scores: 'Standings are up. Advance to return to the lobby.',
};

export default function Host() {
  const roomRef = useRef<Room | null>(null);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pub = useRoom(roomId);

  useWakeLock(!!roomId);

  const claim = async (room: Room, resume?: { row: Awaited<ReturnType<typeof findRoomByCode>>; players: Awaited<ReturnType<typeof fetchPlayers>> }) => {
    roomRef.current = room;
    if (resume?.row) room.resumeFromRow(resume.row, resume.players);
    await room.start();
    sessionStorage.setItem(STORE_KEY, room.code);
    setRoomId(room.id);
  };

  const create = async () => {
    setError(null);
    setClaiming(true);
    try {
      const row = await createRoomRow();
      await claim(new Room(row.id, row.code));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open the bar.');
    } finally {
      setClaiming(false);
    }
  };

  useEffect(() => {
    const stored = sessionStorage.getItem(STORE_KEY);
    if (!stored) return;
    (async () => {
      setClaiming(true);
      try {
        const row = await findRoomByCode(stored);
        if (!row) {
          sessionStorage.removeItem(STORE_KEY);
          return;
        }
        if (await hasActiveHost(row.id)) {
          if (!confirm('Another host session for this room looks active. Take over?')) return;
        }
        const players = await fetchPlayers(row.id);
        await claim(new Room(row.id, row.code), { row, players });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not reopen the room.');
      } finally {
        setClaiming(false);
      }
    })();

    return () => {
      roomRef.current?.leave();
    };
  }, []);

  const act = (type: string, payload?: Record<string, unknown>) => roomRef.current?.hostAction(type, payload ?? {});

  if (!roomId || !pub) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center gap-8 p-6">
        <ConnectionBanner />
        <NeonSign color="#3DE8E0" className="text-4xl">
          HOST DESK
        </NeonSign>
        <button
          onClick={create}
          disabled={claiming}
          className="font-display font-bold text-2xl px-10 py-4 rounded-xl bg-cyanx text-ink active:scale-95 disabled:opacity-40"
        >
          {claiming ? 'Opening…' : 'Open the bar'}
        </button>
        {error && <p className="text-meat font-cond">{error}</p>}
      </div>
    );
  }

  const game = pub.game;

  return (
    <div className="min-h-full max-w-5xl mx-auto p-4 flex flex-col gap-4">
      <ConnectionBanner />
      {/* Top bar */}
      <header className="flex items-center gap-4 rounded-xl border border-line bg-panel px-4 py-3">
        <span className="font-cond uppercase tracking-widest text-dim">Room</span>
        <span className="font-display font-black text-3xl tracking-[0.3em] text-amber">{pub.code}</span>
        <span className="font-cond text-dim ml-auto">
          {pub.players.filter((p) => p.connected).length} in the bar
        </span>
        {game && (
          <button
            onClick={() => confirm('End this game and return everyone to the lobby?') && act('end_game')}
            className="rounded-lg border-2 border-meat text-meat font-cond font-semibold px-3 py-1.5 active:scale-95"
          >
            End game
          </button>
        )}
      </header>

      {/* Game controls */}
      {!game ? (
        <section className="grid sm:grid-cols-3 gap-4">
          {(Object.keys(GAME_META) as GameId[]).map((id) => (
            <button
              key={id}
              onClick={() => act('start_game', { gameId: id })}
              className="rounded-2xl border-2 border-line bg-panel p-5 text-left transition hover:-translate-y-0.5
                hover:shadow-[0_0_25px_var(--card-glow)]"
              style={{ ['--card-glow' as any]: GAME_META[id].accent + '66' }}
            >
              <div className="font-display font-black text-2xl" style={{ color: GAME_META[id].accent }}>
                {GAME_META[id].title}
              </div>
              <div className="mt-1 font-cond text-dim">{GAME_META[id].tagline}</div>
              <div className="mt-3 font-cond font-semibold text-chalk">Start ▸</div>
            </button>
          ))}
        </section>
      ) : (
        <section className="rounded-xl border border-line bg-panel p-4 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-2xl" style={{ color: GAME_META[game.id].accent }}>
              {game.name}
            </span>
            <span className="rounded-full border border-line px-3 py-1 font-mono text-sm uppercase">
              {game.phase}
            </span>
            {game.data?.round && (
              <span className="font-cond text-dim">
                round {game.data.round}/{game.data.totalRounds}
              </span>
            )}
            <ProgressChip data={game.data} />
          </div>
          <p className="font-cond text-lg text-dim">{PHASE_HINTS[game.phase] ?? ''}</p>
          <div className="flex gap-3">
            <button
              onClick={() => act('next')}
              className="flex-1 rounded-xl bg-cyanx text-ink font-display font-black text-2xl py-4 active:scale-[0.98]"
            >
              NEXT PHASE ▸
            </button>
            <button
              onClick={() => act('skip')}
              className="rounded-xl border-2 border-amber text-amber font-display font-bold text-xl px-6 active:scale-95"
            >
              Skip question
            </button>
          </div>
        </section>
      )}

      {/* Players + banter points */}
      <section className="rounded-xl border border-line bg-panel p-4">
        <h2 className="font-cond uppercase tracking-widest text-dim mb-3">Banter console</h2>
        <div className="flex flex-col gap-2">
          {pub.players.map((p) => (
            <div
              key={p.id}
              className={`flex items-center gap-3 rounded-lg border border-line px-3 py-2 ${
                p.connected ? '' : 'opacity-40'
              }`}
            >
              <span className="text-xl">{p.avatar}</span>
              <span className="font-cond font-semibold flex-1 truncate">
                {p.name} {p.ghost && '👻'}
              </span>
              <span className={`font-mono tabular-nums w-20 text-right ${p.score < 0 ? 'text-meat' : 'text-amber'}`}>
                {p.score.toLocaleString()}
              </span>
              {[+500, +100, -500].map((delta) => (
                <button
                  key={delta}
                  onClick={() => act('adjust_score', { playerId: p.id, delta })}
                  className={`rounded-md border px-2.5 py-1 font-mono text-sm active:scale-90 ${
                    delta > 0 ? 'border-cyanx/60 text-cyanx' : 'border-meat/60 text-meat'
                  }`}
                >
                  {delta > 0 ? `+${delta}` : delta}
                </button>
              ))}
              {!p.connected && (
                <button
                  onClick={() => act('remove_player', { playerId: p.id })}
                  title="Remove player"
                  className="rounded-md border border-line px-2.5 py-1 font-mono text-sm text-dim active:scale-90"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
          {pub.players.length === 0 && (
            <p className="font-cond text-dim">
              Nobody yet. Players join at <span className="text-cyanx">{location.host}/play</span> with code{' '}
              <span className="text-amber font-bold">{pub.code}</span>.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

function ProgressChip({ data }: { data: any }) {
  if (data?.expected == null) return null;
  const n = data.submitted ?? data.voted ?? data.answered;
  if (n == null) return null;
  return (
    <span className="ml-auto font-mono text-sm rounded-full bg-ink border border-line px-3 py-1">
      {n}/{data.expected} in
    </span>
  );
}
