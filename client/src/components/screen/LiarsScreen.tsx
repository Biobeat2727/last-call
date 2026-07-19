import { AnimatePresence, motion } from 'framer-motion';
import type { RoomPub } from '../../lib/types';
import { TimerBadge } from '../TimerBar';

/** Speakeasy: oxblood + brass, gilded serif. */
export function LiarsScreen({ pub }: { pub: RoomPub }) {
  const g = pub.game!;
  const d = g.data;

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center gap-8 p-12"
      style={{
        background:
          'radial-gradient(ellipse 100% 70% at 50% 0%, rgba(126,29,51,0.45) 0%, transparent 60%), radial-gradient(ellipse 80% 60% at 50% 110%, rgba(23,61,46,0.5) 0%, transparent 60%)',
      }}
    >
      <header className="text-center">
        <p className="font-cond uppercase tracking-[0.35em] text-brass text-2xl">
          The Liar's Club · Round {d.round} of {d.totalRounds}
        </p>
        {d.category && (
          <p className="mt-1 font-cond uppercase tracking-widest text-dim text-xl">“{d.category}”</p>
        )}
      </header>

      {g.phase !== 'reveal' && (
        <blockquote className="font-speakeasy text-5xl leading-snug text-center max-w-5xl text-chalk">
          {renderFact(d.fact)}
        </blockquote>
      )}

      {g.phase === 'prompt' && (
        <p className="font-cond text-2xl text-brass uppercase tracking-widest animate-pulse">
          Ears on the host — lies open soon
        </p>
      )}

      {g.phase === 'writing' && (
        <div className="flex flex-col items-center gap-4">
          <TimerBadge pub={pub} />
          <p className="font-cond text-3xl text-chalk">
            <span className="text-brass font-bold">{d.submitted}</span> of {d.expected} lies on the table
          </p>
          <div className="flex gap-2">
            {Array.from({ length: d.expected }).map((_, i) => (
              <motion.span
                key={i}
                animate={{ opacity: i < d.submitted ? 1 : 0.25, scale: i < d.submitted ? 1 : 0.8 }}
                className="text-4xl"
              >
                🃏
              </motion.span>
            ))}
          </div>
        </div>
      )}

      {g.phase === 'voting' && (
        <div className="w-full max-w-5xl">
          <div className="grid grid-cols-2 gap-4">
            {d.options.map((o: { text: string }, i: number) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, rotateX: 90 }}
                animate={{ opacity: 1, rotateX: 0 }}
                transition={{ delay: i * 0.25, type: 'spring', stiffness: 200 }}
                className="rounded-xl border-2 border-brass/50 bg-panel/90 px-6 py-5 font-speakeasy text-3xl text-center"
              >
                {o.text}
              </motion.div>
            ))}
          </div>
          <p className="mt-6 text-center font-cond text-2xl text-dim">
            One of these is true. <span className="text-brass">{d.voted}</span> of {d.expected} votes in — pick on
            your phone.
          </p>
        </div>
      )}

      {g.phase === 'reveal' && (
        <div className="w-full max-w-5xl flex flex-col gap-3">
          <AnimatePresence>
            {d.results.map((r: any, i: number) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -40 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.6 }}
                className={`rounded-xl border-2 px-6 py-4 flex items-center gap-5 ${
                  r.isTruth
                    ? 'border-brass bg-brass/15 shadow-[0_0_35px_rgba(217,164,65,0.4)]'
                    : 'border-line bg-panel/80'
                }`}
              >
                <span className="font-speakeasy text-3xl flex-1">{r.text}</span>
                {r.isTruth ? (
                  <span className="font-cond uppercase tracking-widest text-brass text-2xl font-bold">
                    ✦ The truth
                  </span>
                ) : (
                  r.authors.length > 0 && (
                    <span className="font-cond text-xl text-dim">
                      lie by <span className="text-pink">{r.authors.join(', ')}</span>
                    </span>
                  )
                )}
                {r.voters.length > 0 && (
                  <span className="font-cond text-xl text-cyanx">
                    {r.isTruth ? 'found it' : 'fooled'}: {r.voters.join(', ')}
                  </span>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
          {d.deltas.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: d.results.length * 0.6 + 0.4 }}
              className="mt-4 flex flex-wrap justify-center gap-3"
            >
              {d.deltas.map((x: any) => (
                <span key={x.id} className="rounded-full bg-panel border border-brass/40 px-4 py-1 font-mono text-xl">
                  {x.name} <span className="text-brass">+{x.delta}</span>
                </span>
              ))}
            </motion.div>
          )}
        </div>
      )}
    </div>
  );
}

function renderFact(fact: string) {
  const parts = String(fact ?? '').split('____');
  return parts.map((part, i) => (
    <span key={i}>
      {part}
      {i < parts.length - 1 && (
        <span className="inline-block min-w-[6ch] border-b-4 border-brass mx-1 align-baseline">&nbsp;</span>
      )}
    </span>
  ));
}
