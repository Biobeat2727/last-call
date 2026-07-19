import { useEffect, useRef, useState } from 'react';
import { socket } from './socket';
import type { PrivateState, RoomPub } from './types';

/** Subscribes to room state broadcasts. Shared by all three views. */
export function useRoom() {
  const [pub, setPub] = useState<RoomPub | null>(null);
  const [priv, setPriv] = useState<PrivateState | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const onPublic = (state: RoomPub) => setPub(state);
    const onPrivate = (state: PrivateState) => setPriv(state);
    const onToast = (message: string) => {
      setToast(message);
      clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(null), 3000);
    };
    socket.on('room:public', onPublic);
    socket.on('player:private', onPrivate);
    socket.on('toast', onToast);
    return () => {
      socket.off('room:public', onPublic);
      socket.off('player:private', onPrivate);
      socket.off('toast', onToast);
    };
  }, []);

  return { pub, priv, toast };
}

/** Countdown driven by the server's endsAt timestamp (client clocks not trusted). */
export function useCountdown(pub: RoomPub | null) {
  const [msLeft, setMsLeft] = useState<number | null>(null);
  // Offset between server clock and local clock, captured on each state sync
  const offsetRef = useRef(0);

  useEffect(() => {
    if (pub) offsetRef.current = pub.now - Date.now();
  }, [pub]);

  useEffect(() => {
    if (!pub?.endsAt) {
      setMsLeft(null);
      return;
    }
    let raf = 0;
    const tick = () => {
      const serverNow = Date.now() + offsetRef.current;
      setMsLeft(Math.max(0, pub.endsAt! - serverNow));
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [pub?.endsAt]);

  return msLeft;
}
