import Session from '../models/Session';

/*
 * Notifications for a phone whose app is closed.
 *
 * Each signed-in phone gives its push address (an Expo push token) to its own session, so signing a device out,
 * by any road, also stops its notifications. Sending goes to Expo's push service, which hands it to Google (FCM)
 * or Apple. Nothing here may fail or slow the action that caused it: problems are only logged.
 */

export type Push = { title: string; body?: string; screen?: string; params?: Record<string, string>; channel?: 'default' | 'messages' };
const EXPO = 'https://exp.host/--/api/v2/push/send';
const looksRight = (token: unknown): token is string => typeof token === 'string' && token.length < 200 && /^Expo(nent)?PushToken\[[^\]]+\]$/.test(token);

type Outgoing = { to: string; title: string; body: string; data: object; channelId: string };

const deliver = async (messages: Outgoing[]) => {
  for (let i = 0; i < messages.length; i += 100) {
    const part = messages.slice(i, i + 100);
    const res = await fetch(EXPO, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(process.env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` } : {})
      },
      body: JSON.stringify(part.map((m) => ({ ...m, sound: 'default', priority: 'high' }))),
      signal: AbortSignal.timeout(15000)
    });
    const answer: any = await res.json().catch(() => null);
    if (!res.ok || !Array.isArray(answer?.data)) {
      console.error('Push was not accepted:', res.status, JSON.stringify(answer)?.slice(0, 300));
      continue;
    }
    // A phone that removed the app, or turned its address in for a new one, is forgotten.
    const dead = part.filter((_, k) => answer.data[k]?.status === 'error' && answer.data[k]?.details?.error === 'DeviceNotRegistered').map((m) => m.to);
    if (dead.length) await Session.updateMany({ pushToken: { $in: dead } }, { $unset: { pushToken: 1 } });
  }
};

/** How messages leave the server. Tests put their own function here so nothing leaves the machine. */
export const pushTransport: { deliver: (messages: Outgoing[]) => Promise<void> } = { deliver };

export const PushService = {
  looksRight,

  /** Ties this phone's address to this session. One phone belongs to one session: whoever signed in last. */
  async register(sessionId: unknown, token: unknown) {
    if (!looksRight(token)) return { on: false };
    await Session.updateMany({ pushToken: token, _id: { $ne: sessionId } }, { $unset: { pushToken: 1 } });
    await Session.updateOne({ _id: sessionId }, { pushToken: token });
    return { on: true };
  },

  async unregister(sessionId: unknown) {
    await Session.updateOne({ _id: sessionId }, { $unset: { pushToken: 1 } });
    return { on: false };
  },

  /** Sends to every phone these people are signed in on. Does not wait and never throws. */
  send(userIds: unknown[], what: Push) {
    const ids = [...new Set(userIds.map(String))];
    if (!ids.length) return;
    void (async () => {
      try {
        const data = { screen: what.screen ?? '', params: what.params ?? {} };
        for (let i = 0; i < ids.length; i += 1000) {
          const sessions = await Session.find({ userId: { $in: ids.slice(i, i + 1000) }, pushToken: { $exists: true, $ne: null }, expiresAt: { $gt: new Date() } }).select('pushToken');
          const tokens = [...new Set(sessions.map((s: any) => s.pushToken as string))];
          if (!tokens.length) continue;
          await pushTransport.deliver(tokens.map((to) => ({ to, title: what.title.slice(0, 140), body: (what.body ?? '').slice(0, 300), data, channelId: what.channel ?? 'default' })));
        }
      } catch (e) {
        console.error('Could not push a notification:', e);
      }
    })();
  }
};
