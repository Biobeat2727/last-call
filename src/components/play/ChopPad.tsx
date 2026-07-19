import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { publishPlayerAction } from '../../lib/ably';
import type { PrivateState, RoomPub } from '../../lib/types';

const LETTERS = ['A', 'B', 'C', 'D'];

export function ChopPad({ pub, priv, roomId }: { pub: RoomPub; priv: PrivateState; roomId: string }) {
  const g = pub.game!;
  const d = g.data;

  if (g.phase === 'question') {
    const locked = priv.choice !== null && priv.choice !== undefined;
    return (
      <div className="flex-1 flex flex-col gap-3 justify-center">
        <p className="font-display font-bold text-2xl text-center leading-tight">{d.question}</p>
        {d.choices.map((c: string, i: number) => (
          <button
            key={i}
            disabled={locked}
            onClick={() => publishPlayerAction(roomId, priv.playerId, { type: 'answer', choice: i })}
            className={`rounded-xl border-2 px-4 py-4 font-cond font-semibold text-xl text-left flex gap-3 transition
              active:scale-[0.98] ${
                priv.choice === i
                  ? 'border-hazard bg-hazard/25 shadow-[0_0_18px_rgba(255,197,61,0.4)]'
                  : locked
                    ? 'border-line bg-panel/40 opacity-40'
                    : 'border-line bg-panel'
              }`}
          >
            <span className="font-display font-black text-hazard">{LETTERS[i]}</span>
            {c}
          </button>
        ))}
        {locked && <p className="text-center font-cond text-dim">Answer locked. Sweat accordingly.</p>}
      </div>
    );
  }

  if (g.phase === 'results') {
    return priv.onBlock ? (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center">
        <motion.div
          initial={{ scale: 2, rotate: -8 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', damping: 10 }}
          className="caution-stripes rounded-2xl p-1"
        >
          <div className="bg-[#16130a] rounded-xl px-8 py-6">
            <p className="font-display font-black text-4xl uppercase text-meat">You're on the block</p>
          </div>
        </motion.div>
        <p className="font-cond text-xl text-dim">Get your tapping thumb ready.</p>
      </div>
    ) : (
      <Center emoji="😮‍💨" title="Safe" sub="+500. Watch the block from a comfortable distance." />
    );
  }

  if (g.phase === 'minigame') {
    return priv.onBlock ? (
      <TapFrenzy myTaps={priv.myTaps} roomId={roomId} playerId={priv.playerId} />
    ) : (
      <Center emoji="🍿" title="Spectate" sub="They tap for their lives. You sip your drink." />
    );
  }

  // judgment
  if (priv.chopped)
    return <Center emoji="👻" title="CHOPPED" sub="−1000. You haunt the leaderboard now." tone="text-meat" />;
  if (priv.onBlock) return <Center emoji="🪓" title="Survived" sub="The axe passed you by. This time." tone="text-hazard" />;
  return <Center emoji="🍺" title="Untouched" sub="Verdict's on the TV." />;
}

function TapFrenzy({ myTaps, roomId, playerId }: { myTaps: number; roomId: string; playerId: string }) {
  // Optimistic local count so the button feels instant despite the host's throttled sync
  const [local, setLocal] = useState(myTaps ?? 0);
  const count = Math.max(local, myTaps ?? 0);
  const scale = useRef(1);
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-6">
      <p className="font-display font-black text-3xl uppercase text-meat">TAP! TAP! TAP!</p>
      <motion.button
        onPointerDown={() => {
          setLocal((n) => n + 1);
          publishPlayerAction(roomId, playerId, { type: 'tap' });
        }}
        whileTap={{ scale: 0.92 }}
        className="w-64 h-64 rounded-full caution-stripes caution-animated border-8 border-hazard
          shadow-[0_0_50px_rgba(255,197,61,0.45)] flex items-center justify-center select-none"
      >
        <span className="font-display font-black text-6xl text-chalk bg-ink/70 rounded-full w-40 h-40
          flex items-center justify-center tabular-nums"
        >
          {count}
        </span>
      </motion.button>
      <p className="font-cond text-xl text-dim">Bottom half gets chopped.</p>
    </div>
  );
}

function Center({
  emoji,
  title,
  sub,
  tone = 'text-chalk',
}: {
  emoji: string;
  title: string;
  sub: string;
  tone?: string;
}) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center px-4">
      <div className="text-6xl">{emoji}</div>
      <h2 className={`font-display font-black text-4xl uppercase ${tone}`}>{title}</h2>
      <p className="font-cond text-lg text-dim">{sub}</p>
    </div>
  );
}
