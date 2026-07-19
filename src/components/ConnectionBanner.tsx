import { useAblyConnectionState } from '../lib/useRoom';

const SHOW_FOR = new Set(['disconnected', 'suspended', 'failed', 'connecting']);

export function ConnectionBanner() {
  const state = useAblyConnectionState();
  if (!SHOW_FOR.has(state)) return null;
  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-meat text-center py-1 font-cond font-semibold text-sm tracking-wide">
      Reconnecting…
    </div>
  );
}
