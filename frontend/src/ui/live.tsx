import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { io, type Socket } from 'socket.io-client';

import { useAuth } from '@/context/AuthContext';
import api, { API_URL } from '@/services/api';

/*
 * The live connection to the server, one for the whole app while someone is signed in.
 *
 * The server pushes events through it (a new message, a receipt, a notification…); screens listen with `useLive`.
 * It also keeps the numbers on the Messages tab and the bell. Nothing is saved over this connection: screens
 * save through the API as always, so everything still works, only less promptly, when the connection is down.
 */

export type Counts = { chats: number; requests: number; notifications: number };
type Handler = (payload: any) => void;
type Live = {
  counts: Counts;
  /** Asks the server for the numbers again. */
  recount: () => void;
  /** Listens to an event until the returned function is called. */
  on: (event: string, handler: Handler) => () => void;
  send: (event: string, payload: object) => void;
  /** Goes up by one each time the connection comes back, so a screen can fetch what it missed. */
  reconnects: number;
};

const none: Counts = { chats: 0, requests: 0, notifications: 0 };
const LiveContext = createContext<Live>({ counts: none, recount: () => {}, on: () => () => {}, send: () => {}, reconnects: 0 });

export function LiveProvider({ children }: { children: React.ReactNode }) {
  const { user, token } = useAuth();
  const userId = user?._id;
  const [counts, setCounts] = useState<Counts>(none);
  const [reconnects, setReconnects] = useState(0);
  const socket = useRef<Socket | null>(null);
  const handlers = useRef(new Map<string, Set<Handler>>());

  const recount = useCallback(() => {
    api
      .get('/chat/unread')
      .then((r) => setCounts(r.data.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!userId || !token) {
      setCounts(none);
      return;
    }
    const s = io(API_URL.replace(/\/api\/?$/, ''), { auth: { token }, transports: ['websocket'], reconnectionDelayMax: 10_000 });
    socket.current = s;
    // The numbers do not wait for the connection.
    recount();
    let first = true;
    s.on('connect', () => {
      if (!first) {
        recount();
        setReconnects((n) => n + 1);
      }
      first = false;
    });
    s.onAny((event: string, payload: any) => {
      // A message for me has reached this device: the sender's tick becomes two.
      if (event === 'chat:message' && payload?.message && payload.message.senderId !== userId) {
        s.emit('delivered', { conversationId: payload.conversationId, seq: payload.message.seq });
      }
      // An announcement to everyone carries no count: each device adds one to its own.
      if (event === 'notification') setCounts((c) => ({ ...c, notifications: payload?.unread ?? c.notifications + (payload?.bump ? 1 : 0) }));
      else if (event === 'chat:message' || event === 'chat:conversation' || (event === 'chat:receipt' && payload?.userId === userId)) recount();
      handlers.current.get(event)?.forEach((h) => h(payload));
    });
    // Back from the background: the numbers may be old.
    const app = AppState.addEventListener('change', (state) => state === 'active' && recount());
    return () => {
      app.remove();
      s.disconnect();
      socket.current = null;
    };
  }, [userId, token, recount]);

  const value = useMemo<Live>(
    () => ({
      counts,
      recount,
      reconnects,
      on: (event, handler) => {
        const set = handlers.current.get(event) ?? new Set<Handler>();
        handlers.current.set(event, set.add(handler));
        return () => void set.delete(handler);
      },
      send: (event, payload) => void socket.current?.emit(event, payload),
    }),
    [counts, recount, reconnects],
  );
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

export const useLiveLink = () => useContext(LiveContext);
export const useCounts = () => useContext(LiveContext).counts;

/** Runs `handler` each time the server sends `event`, while the screen is mounted. */
export function useLive(event: string, handler: Handler) {
  const { on } = useContext(LiveContext);
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => on(event, (payload) => latest.current(payload)), [on, event]);
}
