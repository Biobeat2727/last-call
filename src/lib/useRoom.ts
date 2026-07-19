import { useEffect, useRef, useState } from 'react';
import type { InboundMessage, ConnectionStateChange } from 'ably';
import { ablyClient, playerChannelName, roomChannelName } from './ably';
import type { PrivateState, RoomPub } from './types';

/** Subscribes to a room's public broadcast channel. Shared by all three views. */
export function useRoom(roomId: string | null) {
  const [pub, setPub] = useState<RoomPub | null>(null);

  useEffect(() => {
    if (!roomId) return;
    const channel = ablyClient.channels.get(roomChannelName(roomId));
    const onPublic = (msg: InboundMessage) => setPub(msg.data as RoomPub);
    channel.subscribe('room:public', onPublic);
    return () => {
      channel.unsubscribe('room:public', onPublic);
    };
  }, [roomId]);

  return pub;
}

/** Subscribes to one player's private channel (their own game data + toasts). Used by Play only. */
export function usePlayerPrivate(roomId: string | null, playerId: string | null) {
  const [priv, setPriv] = useState<PrivateState | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    if (!roomId || !playerId) return;
    const channel = ablyClient.channels.get(playerChannelName(roomId, playerId));
    const onPrivate = (msg: InboundMessage) => setPriv(msg.data as PrivateState);
    const onToast = (msg: InboundMessage) => {
      setToast(msg.data as string);
      clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(null), 3000);
    };
    channel.subscribe('player:private', onPrivate);
    channel.subscribe('toast', onToast);
    return () => {
      channel.unsubscribe('player:private', onPrivate);
      channel.unsubscribe('toast', onToast);
    };
  }, [roomId, playerId]);

  return { priv, toast };
}

/** Ably connection state, for a "reconnecting…" banner. */
export function useAblyConnectionState() {
  const [state, setState] = useState(ablyClient.connection.state);
  useEffect(() => {
    const onChange = (change: ConnectionStateChange) => setState(change.current);
    ablyClient.connection.on(onChange);
    return () => {
      ablyClient.connection.off(onChange);
    };
  }, []);
  return state;
}

/** Countdown driven by the room's endsAt timestamp (client clocks not trusted for gameplay logic, only display). */
export function useCountdown(pub: RoomPub | null) {
  const [msLeft, setMsLeft] = useState<number | null>(null);
  // Offset between the host's clock (embedded in each broadcast) and local clock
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
      const hostNow = Date.now() + offsetRef.current;
      setMsLeft(Math.max(0, pub.endsAt! - hostNow));
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [pub?.endsAt]);

  return msLeft;
}
