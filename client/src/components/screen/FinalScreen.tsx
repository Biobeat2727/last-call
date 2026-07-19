import { AnimatePresence, motion } from 'framer-motion';
import type { RoomPub } from '../../lib/types';
import { TimerBadge } from '../TimerBar';

/** Glitch cyber: magenta/cyan chromatic split, scanlines. */
export function FinalScreen({ pub }: { pub: RoomPub }) {
  const g = pub.game!;
  const d = g.data;

  return (
    <div className="scanlines relative min-h-screen flex flex-col items-center justify-center gap-10 p-12">
      <header className="text-center">
        <p className="font-mono uppercase tracking-[0.4em] text-volt text-2xl glitch inline-block">
          THE FINAL STAND
        </p>
        <p className="font-mono text-dim text-lg mt-1">
          {String(d.round).padStart(2, '0')} / {String(d.totalRounds).padStart(2, '0')}
        </p>
      </header>

      {g.phase === 'question' && (
        <>
          <motion.h2
            key={d.statement}
            initial={{ opacity: 0, scale: 1.15 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', damping: 14 }}
            className="font-display font-black text-6xl text-center max-w-5xl leading-tight"
          >
            {d.statement}
          </motion.h2>
          <div className="flex items-center gap-14">
            <span className="font-display font-black text-5xl text-ice drop-shadow-[0_0_18px_#39D6FF]">
              TRUE
            </span>
            <TimerBadge pub={pub} />
            <span className="font-display font-black text-5xl text-volt drop-shadow-[0_0_18px_#FF2BD1]">
              FALSE
            </span>
          </div>
          <p className="font-mono text-xl text-dim">
            {d.answered}/{d.expected} locked in
          </p>
        </>
      )}

      {g.phase === 'reveal' && (
        <>
          <h2 className="font-display font-bold text-4xl text-center max-w-4xl text-dim">{d.statement}</h2>
          <motion.div
            initial={{ scale: 3, opacity: 0, rotate: -6 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={{ type: 'spring', damping: 12 }}
            className={`font-display font-black text-9xl glitch ${d.answer ? 'text-ice' : 'text-volt'}`}
          >
            {d.answer ? 'TRUE' : 'FALSE'}
          </motion.div>
          <div className="grid grid-cols-2 gap-10 w-full max-w-4xl text-center">
            <div>
              <p className="font-mono uppercase text-ice text-xl mb-2">+500 · survived</p>
              <p className="font-cond text-2xl">{d.correct.length ? d.correct.join(', ') : '—'}</p>
            </div>
            <div>
              <p className="font-mono uppercase text-volt text-xl mb-2">wrong / frozen</p>
              <p className="font-cond text-2xl">{d.wrong.length ? d.wrong.join(', ') : '—'}</p>
            </div>
          </div>
        </>
      )}

      {/* Sabotage banners */}
      <div className="absolute bottom-8 left-0 right-0 flex flex-col items-center gap-2 pointer-events-none">
        <AnimatePresence>
          {(d.sabotages ?? []).map((s: any, i: number) => (
            <motion.div
              key={`${s.from}-${s.to}-${i}`}
              initial={{ x: -400, opacity: 0, skewX: -20 }}
              animate={{ x: 0, opacity: 1, skewX: 0 }}
              exit={{ x: 400, opacity: 0 }}
              transition={{ type: 'spring', damping: 14 }}
              className="glitch font-mono font-bold text-2xl bg-panel border-2 border-volt px-6 py-2 rounded-lg"
            >
              ⚡ {s.from} SABOTAGED {s.to} ⚡
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
