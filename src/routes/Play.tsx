import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ablyClient, roomChannelName } from '../lib/ably';
import { findRoomByCode } from '../lib/gameEngine/room';
import { useRoom, usePlayerPrivate } from '../lib/useRoom';
import { NeonSign } from '../components/NeonSign';
import { TimerBar } from '../components/TimerBar';
import { ConnectionBanner } from '../components/ConnectionBanner';
import { LiarsPad } from '../components/play/LiarsPad';
import { ChopPad } from '../components/play/ChopPad';
import { FinalPad } from '../components/play/FinalPad';
import { GAME_META } from '../lib/types';

const STORE_KEY = 'lastcall:player';

interface Stored {
  code: string;
  roomId: string;
  playerId: string;
  name: string;
}

export default function Play() {
  const [roomId, setRoomId] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');

  const pub = useRoom(roomId);
  const { priv, toast } = usePlayerPrivate(roomId, playerId);

  const join = async (codeInput: string, nameInput: string, existingPlayerId?: string) => {
    setError(null);
    setJoining(true);
    try {
      const row = await findRoomByCode(codeInput);
      if (!row) {
        sessionStorage.removeItem(STORE_KEY);
        setError('No room with that code. Check the TV.');
        return;
      }
      const cleanName = nameInput.trim().slice(0, 14);
      if (!cleanName) {
        setError('Pick a name first.');
        return;
      }
      const pid = existingPlayerId ?? crypto.randomUUID().slice(0, 8);
      await ablyClient.channels.get(roomChannelName(row.id)).presence.enter({ role: 'player', playerId: pid, name: cleanName });
      const stored: Stored = { code: row.code, roomId: row.id, playerId: pid, name: cleanName };
      sessionStorage.setItem(STORE_KEY, JSON.stringify(stored));
      setRoomId(row.id);
      setPlayerId(pid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join.');
    } finally {
      setJoining(false);
    }
  };

  // Auto-rejoin (page refresh, dropped wifi)
  useEffect(() => {
    const stored = sessionStorage.getItem(STORE_KEY);
    if (!stored) return;
    try {
      const { code, name, playerId } = JSON.parse(stored) as Stored;
      void join(code, name, playerId);
    } catch {}
  }, []);

  // Re-announce presence after an Ably reconnect so the host sees us as connected again.
  useEffect(() => {
    if (!roomId || !playerId) return;
    const onConnected = () => {
      const stored = sessionStorage.getItem(STORE_KEY);
      if (!stored) return;
      try {
        const { name } = JSON.parse(stored) as Stored;
        ablyClient.channels
          .get(roomChannelName(roomId))
          .presence.enter({ role: 'player', playerId, name })
          .catch(() => {});
      } catch {}
    };
    ablyClient.connection.on('connected', onConnected);
    return () => {
      ablyClient.connection.off('connected', onConnected);
    };
  }, [roomId, playerId]);

  if (!roomId || !playerId || !pub || !priv) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center gap-8 p-6">
        <ConnectionBanner />
        <NeonSign color="#FF3D8A" className="text-4xl">
          LAST CALL
        </NeonSign>
        <form
          className="w-full max-w-xs flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void join(code, name);
          }}
        >
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 4))}
            placeholder="ROOM CODE"
            autoCapitalize="characters"
            autoCorrect="off"
            className="bg-panel border-2 border-line rounded-xl text-center font-display font-black text-4xl
              tracking-[0.35em] py-4 outline-none focus:border-pink uppercase placeholder:text-dim/50 placeholder:tracking-normal placeholder:text-2xl"
          />
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            maxLength={14}
            className="bg-panel border-2 border-line rounded-xl text-center font-cond font-semibold text-2xl
              py-3 outline-none focus:border-pink placeholder:text-dim/50"
          />
          <button
            className="font-display font-bold text-2xl py-4 rounded-xl bg-pink text-ink active:scale-95 transition
              disabled:opacity-40"
            disabled={code.length !== 4 || !name.trim() || joining}
          >
            {joining ? 'Walking in…' : 'Walk in'}
          </button>
          {error && <p className="text-meat font-cond text-lg text-center">{error}</p>}
        </form>
      </div>
    );
  }

  const me = pub.players.find((p) => p.id === priv.playerId);
  const accent = pub.game ? GAME_META[pub.game.id].accent : '#FF3D8A';

  return (
    <div className="min-h-full flex flex-col">
      <ConnectionBanner />
      <TimerBar pub={pub} accent={accent} />
      {/* Sticky identity bar */}
      <header className="flex items-center gap-3 px-4 py-3 border-b border-line bg-panel/70">
        <span className="text-2xl relative">
          {me?.avatar}
          {me?.ghost && <span className="absolute -top-1 -right-2 text-sm">👻</span>}
        </span>
        <span className="font-cond font-semibold text-lg flex-1 truncate">{me?.name}</span>
        <motion.span
          key={me?.score}
          initial={{ scale: 1.4 }}
          animate={{ scale: 1 }}
          className={`font-mono text-lg tabular-nums ${(me?.score ?? 0) < 0 ? 'text-meat' : 'text-amber'}`}
        >
          {me?.score.toLocaleString()}
        </motion.span>
      </header>

      <main className="flex-1 flex flex-col p-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={pub.phase === 'lobby' ? 'lobby' : `${pub.game!.id}:${pub.game!.phase}`}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.22 }}
            className="flex-1 flex flex-col"
          >
            {pub.phase === 'lobby' ? (
              <LobbyPad />
            ) : pub.game!.phase === 'scores' ? (
              <ScoresPad rank={pub.players.findIndex((p) => p.id === priv.playerId) + 1} />
            ) : pub.game!.id === 'liars-club' ? (
              <LiarsPad pub={pub} priv={priv} roomId={roomId} />
            ) : pub.game!.id === 'chopping-block' ? (
              <ChopPad pub={pub} priv={priv} roomId={roomId} />
            ) : (
              <FinalPad pub={pub} priv={priv} roomId={roomId} />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className="fixed bottom-6 left-4 right-4 z-50 rounded-xl border-2 border-pink bg-panel px-4 py-3
              text-center font-cond font-semibold text-lg shadow-[0_0_25px_rgba(255,61,138,0.5)]"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function LobbyPad() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center">
      <div className="text-6xl animate-bounce">🍻</div>
      <h2 className="font-display font-black text-3xl uppercase">You're in</h2>
      <p className="font-cond text-xl text-dim max-w-xs">
        Eyes on the big screen. The host will kick things off when the bar's ready.
      </p>
    </div>
  );
}

function ScoresPad({ rank }: { rank: number }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center">
      <div className="font-display font-black text-7xl text-amber">#{rank || '—'}</div>
      <p className="font-cond text-xl text-dim">That's where you stand. Full board's on the TV.</p>
    </div>
  );
}
