import type { RoomPub } from '../lib/types';
import { useCountdown } from '../lib/useRoom';

export function TimerBar({ pub, accent = '#FFB021' }: { pub: RoomPub | null; accent?: string }) {
  const msLeft = useCountdown(pub);
  if (msLeft === null || !pub?.phaseMs) return null;
  const frac = Math.max(0, Math.min(1, msLeft / pub.phaseMs));
  const urgent = msLeft < 5000;
  return (
    <div className="fixed top-0 left-0 right-0 z-40 h-2 bg-black/60">
      <div
        className="h-full transition-[width] duration-100 ease-linear"
        style={{
          width: `${frac * 100}%`,
          background: urgent ? '#E23B2E' : accent,
          boxShadow: `0 0 12px ${urgent ? '#E23B2E' : accent}`,
        }}
      />
    </div>
  );
}

export function TimerBadge({ pub }: { pub: RoomPub | null }) {
  const msLeft = useCountdown(pub);
  if (msLeft === null) return null;
  const s = Math.ceil(msLeft / 1000);
  return (
    <div
      className={`font-mono font-bold text-4xl tabular-nums ${s <= 5 ? 'text-meat animate-pulse' : 'text-chalk'}`}
    >
      {s}
    </div>
  );
}
