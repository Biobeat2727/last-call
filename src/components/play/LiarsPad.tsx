import { useState } from 'react';
import { motion } from 'framer-motion';
import { publishPlayerAction } from '../../lib/ably';
import type { PrivateState, RoomPub } from '../../lib/types';

export function LiarsPad({ pub, priv, roomId }: { pub: RoomPub; priv: PrivateState; roomId: string }) {
  const g = pub.game!;
  const d = g.data;
  const [draft, setDraft] = useState('');

  if (g.phase === 'prompt') {
    return (
      <Center>
        <p className="font-cond uppercase tracking-widest text-brass text-lg">{d.category}</p>
        <p className="font-speakeasy text-2xl leading-snug">{d.fact}</p>
        <p className="font-cond text-dim text-lg">Get your lie ready…</p>
      </Center>
    );
  }

  if (g.phase === 'writing') {
    return (
      <div className="flex-1 flex flex-col gap-4 justify-center">
        <p className="font-speakeasy text-xl leading-snug text-center">{d.fact}</p>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) publishPlayerAction(roomId, priv.playerId, { type: 'lie', text: draft });
          }}
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={60}
            placeholder="Fill the blank with a lie…"
            className="bg-panel border-2 border-brass/60 rounded-xl px-4 py-4 font-cond text-xl outline-none
              focus:border-brass placeholder:text-dim/60"
          />
          <button
            className="font-display font-bold text-2xl py-4 rounded-xl bg-brass text-ink active:scale-95 transition
              disabled:opacity-40"
            disabled={!draft.trim()}
          >
            {priv.submitted ? 'Update the lie' : 'Slide it across the bar'}
          </button>
        </form>
        {priv.submitted && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center font-cond text-lg">
            Locked in: <span className="text-brass font-semibold">“{priv.myLie}”</span>
          </motion.p>
        )}
      </div>
    );
  }

  if (g.phase === 'voting') {
    return (
      <div className="flex-1 flex flex-col gap-3 justify-center">
        <p className="font-cond text-center uppercase tracking-widest text-brass text-lg">Which one is true?</p>
        {d.options.map((o: { text: string }, i: number) => {
          const isMine = priv.mine?.[i];
          const isPicked = priv.votedIndex === i;
          return (
            <button
              key={i}
              disabled={isMine}
              onClick={() => publishPlayerAction(roomId, priv.playerId, { type: 'vote', index: i })}
              className={`rounded-xl border-2 px-4 py-4 font-speakeasy text-xl text-left transition active:scale-[0.98] ${
                isPicked
                  ? 'border-brass bg-brass/25 shadow-[0_0_18px_rgba(217,164,65,0.45)]'
                  : isMine
                    ? 'border-line bg-panel/40 opacity-40'
                    : 'border-line bg-panel'
              }`}
            >
              {o.text}
              {isMine && <span className="block font-cond text-sm text-dim mt-1">your lie — hands off</span>}
            </button>
          );
        })}
      </div>
    );
  }

  // reveal
  const myDelta = d.deltas?.find((x: any) => x.id === priv.playerId)?.delta ?? 0;
  return (
    <Center>
      <p className="font-speakeasy text-3xl">{myDelta > 0 ? `+${myDelta}` : 'Nothing this round'}</p>
      <p className="font-cond text-dim text-lg">The reveal's on the big screen. Act natural.</p>
    </Center>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center px-2">{children}</div>;
}
