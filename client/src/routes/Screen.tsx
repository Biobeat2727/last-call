import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { socket } from '../lib/socket';
import { useRoom } from '../lib/useRoom';
import { NeonSign } from '../components/NeonSign';
import { TimerBar } from '../components/TimerBar';
import { Leaderboard } from '../components/Leaderboard';
import { LiarsScreen } from '../components/screen/LiarsScreen';
import { ChopScreen } from '../components/screen/ChopScreen';
import { FinalScreen } from '../components/screen/FinalScreen';
import { GAME_META } from '../lib/types';

export default function Screen() {
  const { pub } = useRoom();
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState('');

  const join = (code: string) => {
    socket.emit('screen:join', { code }, (res: any) => {
      if (res?.ok) {
        sessionStorage.setItem('lastcall:screen', res.code);
        setJoined(true);
        setError(null);
      } else {
        sessionStorage.removeItem('lastcall:screen');
        setJoined(false);
        setError(res?.error ?? 'Could not join.');
      }
    });
  };

  useEffect(() => {
    const stored = new URLSearchParams(location.search).get('code') || sessionStorage.getItem('lastcall:screen');
    const rejoin = () => stored && join(stored);
    if (socket.connected) rejoin();
    socket.on('connect', rejoin);
    return () => {
      socket.off('connect', rejoin);
    };
  }, []);

  if (!joined || !pub) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center gap-10 p-8">
        <NeonSign color="#FFB021" className="text-6xl">
          LAST CALL
        </NeonSign>
        <form
          className="flex flex-col items-center gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            join(codeInput);
          }}
        >
          <label className="text-dim font-cond text-2xl tracking-widest uppercase">
            Enter the room code from the host
          </label>
          <input
            autoFocus
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase().slice(0, 4))}
            className="bg-panel border-2 border-line rounded-2xl text-center font-display font-black text-6xl
              tracking-[0.4em] w-72 py-4 outline-none focus:border-amber uppercase"
            placeholder="CODE"
          />
          <button className="font-display font-bold text-2xl px-10 py-3 rounded-xl bg-amber text-ink hover:brightness-110">
            Put it on the TV
          </button>
          {error && <p className="text-meat font-cond text-xl">{error}</p>}
        </form>
      </div>
    );
  }

  const accent = pub.game ? GAME_META[pub.game.id].accent : '#FFB021';

  return (
    <div className="min-h-full relative overflow-hidden">
      <TimerBar pub={pub} accent={accent} />
      <AnimatePresence mode="wait">
        {pub.phase === 'lobby' ? (
          <motion.div
            key="lobby"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.4 }}
          >
            <LobbyScreen pub={pub} />
          </motion.div>
        ) : (
          <motion.div
            key={pub.game!.id + (pub.game!.phase === 'scores' ? ':scores' : '')}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -30 }}
            transition={{ duration: 0.35 }}
          >
            {pub.game!.phase === 'scores' ? (
              <ScoresScreen pub={pub} />
            ) : pub.game!.id === 'liars-club' ? (
              <LiarsScreen pub={pub} />
            ) : pub.game!.id === 'chopping-block' ? (
              <ChopScreen pub={pub} />
            ) : (
              <FinalScreen pub={pub} />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function LobbyScreen({ pub }: { pub: NonNullable<ReturnType<typeof useRoom>['pub']> }) {
  const joinUrl = `${location.host}/play`;
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-10 p-10">
      <NeonSign color="#FF3D8A" className="text-7xl">
        LAST CALL
      </NeonSign>
      <div className="flex items-center gap-4">
        {pub.code.split('').map((ch, i) => (
          <motion.span
            key={i}
            initial={{ opacity: 0, y: 20, rotate: -6 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ delay: 0.6 + i * 0.15, type: 'spring', stiffness: 300 }}
            className="marquee-letter text-8xl w-32 h-36"
            style={{ ['--glow' as any]: '#FFB021' }}
          >
            {ch}
          </motion.span>
        ))}
      </div>
      <p className="font-cond text-3xl text-dim tracking-wide">
        Grab your phone → <span className="text-cyanx font-semibold">{joinUrl}</span> → enter the code
      </p>
      <div className="flex flex-wrap justify-center gap-4 max-w-4xl min-h-[6rem]">
        <AnimatePresence>
          {pub.players.map((p) => (
            <motion.div
              key={p.id}
              initial={{ scale: 0, rotate: -15 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 20 }}
              className={`flex items-center gap-2 rounded-full border-2 border-line bg-panel px-5 py-2 ${
                p.connected ? '' : 'opacity-40'
              }`}
            >
              <span className="text-3xl">{p.avatar}</span>
              <span className="font-cond font-semibold text-2xl">{p.name}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <p className="text-dim font-cond text-xl uppercase tracking-widest animate-pulse">
        Waiting on the host to pour the first round…
      </p>
    </div>
  );
}

function ScoresScreen({ pub }: { pub: NonNullable<ReturnType<typeof useRoom>['pub']> }) {
  const meta = GAME_META[pub.game!.id];
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-8 p-10">
      <NeonSign color={meta.accent} className="text-5xl">
        {meta.title}
      </NeonSign>
      <h2 className="font-display font-black text-6xl uppercase">Standings</h2>
      <div className="w-full max-w-2xl">
        <Leaderboard players={pub.players} big />
      </div>
      <p className="text-dim font-cond text-xl uppercase tracking-widest">Back to the bar — host picks the next game</p>
    </div>
  );
}
