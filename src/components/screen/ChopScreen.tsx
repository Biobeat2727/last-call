import { AnimatePresence, motion } from 'framer-motion';
import type { RoomPub } from '../../lib/types';
import { TimerBadge } from '../TimerBar';

const LETTERS = ['A', 'B', 'C', 'D'];

/** Butcher industrial: hazard stripes, stencil-condensed type, meat red. */
export function ChopScreen({ pub }: { pub: RoomPub }) {
  const g = pub.game!;
  const d = g.data;

  return (
    <div className="min-h-screen flex flex-col">
      <div className="caution-stripes caution-animated h-5" />
      <div className="flex-1 flex flex-col items-center justify-center gap-8 p-12">
        <header className="text-center">
          <p className="font-display font-black uppercase text-4xl tracking-wide text-hazard">
            The Chopping Block
          </p>
          {d.round && (
            <p className="font-cond uppercase tracking-widest text-dim text-xl">
              Round {d.round} of {d.totalRounds}
            </p>
          )}
        </header>

        {(g.phase === 'question' || g.phase === 'results') && (
          <>
            <h2 className="font-display font-bold text-5xl text-center max-w-5xl leading-tight">
              {d.question}
            </h2>
            <div className="grid grid-cols-2 gap-4 w-full max-w-4xl">
              {d.choices.map((c: string, i: number) => {
                const isCorrect = g.phase === 'results' && i === d.correct;
                const isWrong = g.phase === 'results' && i !== d.correct;
                return (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: isWrong ? 0.35 : 1, y: 0, scale: isCorrect ? 1.04 : 1 }}
                    transition={{ delay: g.phase === 'question' ? i * 0.12 : 0 }}
                    className={`rounded-xl border-2 px-6 py-5 flex items-center gap-4 text-3xl font-cond font-semibold ${
                      isCorrect
                        ? 'border-hazard bg-hazard/20 shadow-[0_0_30px_rgba(255,197,61,0.5)]'
                        : 'border-line bg-panel/90'
                    }`}
                  >
                    <span className="font-display font-black text-hazard">{LETTERS[i]}</span>
                    <span className="flex-1">{c}</span>
                    {g.phase === 'results' && (
                      <span className="font-mono text-xl text-dim">{d.counts?.[i] ?? 0}</span>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </>
        )}

        {g.phase === 'question' && (
          <div className="flex items-center gap-6">
            <TimerBadge pub={pub} />
            <p className="font-cond text-2xl text-dim">
              {d.answered} of {d.expected} answered
            </p>
          </div>
        )}

        {g.phase === 'results' && (
          <motion.div
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.5, type: 'spring', stiffness: 200 }}
            className="w-full max-w-4xl rounded-2xl border-4 border-hazard overflow-hidden"
          >
            <div className="caution-stripes py-2 text-center">
              <span className="font-display font-black text-3xl uppercase tracking-widest text-ink bg-hazard/0 px-4 py-0.5 rounded"
                style={{ background: 'rgba(255,197,61,0.92)' }}
              >
                ⚠ The Chopping Block ⚠
              </span>
            </div>
            <div className="bg-[#16130a] p-6 flex flex-wrap justify-center gap-4 min-h-[5rem]">
              {d.block.length === 0 ? (
                <p className="font-cond text-2xl text-hazard">Nobody! The whole bar survives. Boring.</p>
              ) : (
                d.block.map((p: any, i: number) => (
                  <motion.div
                    key={p.id}
                    initial={{ y: -80, opacity: 0, rotate: -10 }}
                    animate={{ y: 0, opacity: 1, rotate: 0 }}
                    transition={{ delay: 0.8 + i * 0.15, type: 'spring', damping: 12 }}
                    className="flex items-center gap-2 rounded-lg border-2 border-meat bg-meat/15 px-4 py-2"
                  >
                    <span className="text-3xl">{p.avatar}</span>
                    <span className="font-cond font-bold text-2xl">{p.name}</span>
                  </motion.div>
                ))
              )}
            </div>
          </motion.div>
        )}

        {g.phase === 'minigame' && (
          <div className="w-full max-w-5xl flex flex-col items-center gap-6">
            <div className="flex items-center gap-6">
              <TimerBadge pub={pub} />
              <p className="font-display font-black text-4xl uppercase text-meat">Tap or get chopped!</p>
            </div>
            <div className="flex items-end justify-center gap-8 h-80 w-full">
              {d.block.map((p: any) => {
                const max = Math.max(60, d.soloTarget ?? 0, ...d.block.map((b: any) => b.taps));
                const pct = Math.min(100, (p.taps / max) * 100);
                return (
                  <div key={p.id} className="flex flex-col items-center gap-2 h-full justify-end">
                    <span className="font-mono text-2xl text-hazard">{p.taps}</span>
                    <div className="relative w-20 flex-1 max-h-56 rounded-lg border-2 border-line bg-panel overflow-hidden">
                      <div
                        className="tap-meter-fill absolute bottom-0 left-0 right-0"
                        style={{
                          height: `${pct}%`,
                          background: 'linear-gradient(to top, #E23B2E, #FFC53D)',
                        }}
                      />
                      {d.soloTarget && (
                        <div
                          className="absolute left-0 right-0 border-t-2 border-dashed border-chalk/70"
                          style={{ bottom: `${(d.soloTarget / max) * 100}%` }}
                        />
                      )}
                    </div>
                    <span className="text-4xl">{p.avatar}</span>
                    <span className="font-cond font-semibold text-xl">{p.name}</span>
                  </div>
                );
              })}
            </div>
            {d.soloTarget && (
              <p className="font-cond text-2xl text-dim">
                Solo on the block: hit <span className="text-hazard font-bold">{d.soloTarget}</span> taps to survive
              </p>
            )}
          </div>
        )}

        {g.phase === 'judgment' && (
          <div className="w-full max-w-4xl flex flex-col items-center gap-8">
            <h2 className="font-display font-black text-6xl uppercase text-meat">The verdict</h2>
            <div className="flex flex-wrap justify-center gap-5">
              <AnimatePresence>
                {d.chopped.map((p: any, i: number) => (
                  <motion.div
                    key={p.id}
                    initial={{ scale: 1.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: i * 0.35, type: 'spring', damping: 10 }}
                    className="relative flex flex-col items-center gap-1 rounded-xl border-2 border-meat bg-meat/10 px-8 py-4"
                  >
                    <span className="text-6xl grayscale opacity-70">{p.avatar}</span>
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: i * 0.35 + 0.3, type: 'spring' }}
                      className="absolute -top-4 -right-3 text-5xl drop-shadow-[0_0_10px_rgba(160,220,255,0.9)]"
                    >
                      👻
                    </motion.span>
                    <span className="font-cond font-bold text-2xl">{p.name}</span>
                    <span className="font-mono text-meat text-xl">−{d.penalty}</span>
                    <span className="font-mono text-dim text-sm">{p.taps} taps</span>
                  </motion.div>
                ))}
              </AnimatePresence>
              {d.chopped.length === 0 && (
                <p className="font-cond text-3xl text-hazard">Everyone tapped their way out. Respect.</p>
              )}
            </div>
            {d.survived.length > 0 && (
              <p className="font-cond text-2xl text-dim">
                Survived the block:{' '}
                <span className="text-hazard">{d.survived.map((p: any) => p.name).join(', ')}</span>
              </p>
            )}
          </div>
        )}
      </div>
      <div className="caution-stripes caution-animated h-5" />
    </div>
  );
}
