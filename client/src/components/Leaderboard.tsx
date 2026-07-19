import { motion } from 'framer-motion';
import type { PlayerPub } from '../lib/types';

export function Leaderboard({
  players,
  big = false,
  limit,
}: {
  players: PlayerPub[];
  big?: boolean;
  limit?: number;
}) {
  const list = limit ? players.slice(0, limit) : players;
  return (
    <ol className={`flex flex-col ${big ? 'gap-3' : 'gap-2'}`}>
      {list.map((p, i) => (
        <motion.li
          key={p.id}
          layout
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: 'spring', stiffness: 350, damping: 28 }}
          className={`flex items-center gap-3 rounded-xl border border-line bg-panel/80 ${
            big ? 'px-5 py-3' : 'px-3 py-2'
          } ${p.connected ? '' : 'opacity-40'}`}
        >
          <span className={`font-display font-bold text-dim ${big ? 'text-2xl w-8' : 'text-lg w-6'}`}>
            {i + 1}
          </span>
          <span className={`relative ${big ? 'text-3xl' : 'text-xl'}`}>
            {p.avatar}
            {p.ghost && (
              <span className="absolute -top-1 -right-2 text-base drop-shadow-[0_0_6px_rgba(160,220,255,0.9)]">
                👻
              </span>
            )}
          </span>
          <span
            className={`flex-1 font-cond font-semibold tracking-wide truncate ${
              big ? 'text-2xl' : 'text-base'
            } ${p.ghost ? 'text-dim line-through decoration-2' : ''}`}
          >
            {p.name}
          </span>
          <span className={`font-mono tabular-nums ${big ? 'text-2xl' : 'text-base'} ${p.score < 0 ? 'text-meat' : 'text-amber'}`}>
            {p.score.toLocaleString()}
          </span>
        </motion.li>
      ))}
      {list.length === 0 && <li className="text-dim font-cond text-lg">Nobody yet — get in here.</li>}
    </ol>
  );
}
