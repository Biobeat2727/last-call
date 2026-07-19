import { useEffect, useRef } from 'react';

/**
 * Keeps the host's screen from sleeping while a room is open — a browser tab
 * that gets backgrounded/locked can have its setTimeouts throttled or fully
 * suspended, silently stalling phase timers mid-round.
 */
export function useWakeLock(active: boolean) {
  const lockRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;

    let cancelled = false;
    const acquire = async () => {
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (cancelled) {
          void lock.release();
          return;
        }
        lockRef.current = lock;
      } catch {
        // best-effort — e.g. denied, or the tab isn't visible yet
      }
    };

    void acquire();
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && !lockRef.current) void acquire();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      void lockRef.current?.release();
      lockRef.current = null;
    };
  }, [active]);
}
