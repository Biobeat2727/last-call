import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { publishPlayerAction } from '../../lib/ably';
import type { PrivateState, RoomPub } from '../../lib/types';

export function FinalPad({ pub, priv, roomId }: { pub: RoomPub; priv: PrivateState; roomId: string }) {
  const g = pub.game!;
  const d = g.data;
  const [showTargets, setShowTargets] = useState(false);

  if (g.phase === 'question') {
    const locked = priv.answered !== null && priv.answered !== undefined;
    return (
      <div className={`flex-1 flex flex-col gap-4 justify-center transition-all duration-500 ${priv.sabotaged ? 'scrambled' : ''}`}>
        {priv.sabotaged && (
          <p className="font-mono text-volt text-center text-lg glitch">⚡ SABOTAGED ⚡</p>
        )}
        <p className="font-display font-bold text-2xl text-center leading-tight">{d.statement}</p>
        <div className="grid grid-cols-2 gap-4 h-48">
          <button
            disabled={locked}
            onClick={() => publishPlayerAction(roomId, priv.playerId, { type: 'answer', value: true })}
            className={`rounded-2xl font-display font-black text-4xl border-4 transition active:scale-95 ${
              priv.answered === true
                ? 'border-ice bg-ice/30 text-ice shadow-[0_0_25px_rgba(57,214,255,0.5)]'
                : locked
                  ? 'border-line bg-panel/40 opacity-40'
                  : 'border-ice/60 bg-panel text-ice'
            }`}
          >
            TRUE
          </button>
          <button
            disabled={locked}
            onClick={() => publishPlayerAction(roomId, priv.playerId, { type: 'answer', value: false })}
            className={`rounded-2xl font-display font-black text-4xl border-4 transition active:scale-95 ${
              priv.answered === false
                ? 'border-volt bg-volt/30 text-volt shadow-[0_0_25px_rgba(255,43,209,0.5)]'
                : locked
                  ? 'border-line bg-panel/40 opacity-40'
                  : 'border-volt/60 bg-panel text-volt'
            }`}
          >
            FALSE
          </button>
        </div>

        {priv.sabotage && (
          <div className="mt-2">
            {!showTargets ? (
              <motion.button
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                onClick={() => setShowTargets(true)}
                className="w-full rounded-xl border-2 border-volt bg-volt/15 py-4 font-mono font-bold text-xl
                  text-volt glitch active:scale-95"
              >
                ☠ SABOTAGE ☠
              </motion.button>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="font-mono text-center text-volt">Pick your victim (top half):</p>
                <AnimatePresence>
                  {priv.sabotage.targets.map((t: any, i: number) => (
                    <motion.button
                      key={t.id}
                      initial={{ x: -30, opacity: 0 }}
                      animate={{ x: 0, opacity: 1 }}
                      transition={{ delay: i * 0.06 }}
                      onClick={() => {
                        publishPlayerAction(roomId, priv.playerId, { type: 'sabotage', targetId: t.id });
                        setShowTargets(false);
                      }}
                      className="rounded-xl border-2 border-volt/50 bg-panel px-4 py-3 font-cond font-semibold
                        text-lg flex items-center gap-3 active:scale-95"
                    >
                      <span className="text-2xl">{t.avatar}</span> {t.name}
                    </motion.button>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // reveal
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center">
      {priv.answered === null ? (
        <>
          <div className="text-6xl">🥶</div>
          <p className="font-display font-black text-3xl uppercase text-dim">Froze up</p>
        </>
      ) : priv.wasCorrect ? (
        <>
          <div className="text-6xl">⚡</div>
          <p className="font-display font-black text-4xl uppercase text-ice">+500</p>
        </>
      ) : (
        <>
          <div className="text-6xl">💥</div>
          <p className="font-display font-black text-4xl uppercase text-volt">Wrong</p>
        </>
      )}
      <p className="font-cond text-lg text-dim">Next one's coming fast.</p>
    </div>
  );
}
