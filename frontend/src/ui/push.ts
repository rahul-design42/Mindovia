import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import api from '@/services/api';

import { go } from './kit';
import { R, type ScreenKey } from './routes';

/*
 * Notifications while the app is closed.
 *
 * After sign-in the phone asks for permission once, gets its push address and gives it to the server, which keeps
 * it on this device's session: signing out stops them. While the app is open nothing pops up, because the bell and
 * the Messages tab already show it live. Pressing a notification opens the screen it is about.
 *
 * Not in the browser, and not in Expo Go, which cannot receive them: the library is not even loaded there.
 */

type Lib = typeof import('expo-notifications');
const able = Platform.OS !== 'web' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;
let lib: Lib | null = null;
const load = (): Lib | null => {
  if (!able) return null;
  if (!lib) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    lib = require('expo-notifications') as Lib;
    lib.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
    });
  }
  return lib;
};

async function register() {
  const N = load();
  if (!N) return;
  try {
    if (Platform.OS === 'android') {
      // Android asks for permission only once a channel exists. People can silence each one in the phone's settings.
      await N.setNotificationChannelAsync('default', { name: 'General', importance: N.AndroidImportance.HIGH });
      await N.setNotificationChannelAsync('messages', { name: 'Messages', importance: N.AndroidImportance.HIGH });
    }
    let permission = await N.getPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) permission = await N.requestPermissionsAsync();
    if (!permission.granted) {
      await api.delete('/notifications/push').catch(() => {});
      return;
    }
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const token = await N.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    await api.put('/notifications/push', { token: token.data });
  } catch {
    // No Google services on this phone, or no internet now: the app works without them and tries again next start.
  }
}

const opened = new Set<string>();
function open(response: import('expo-notifications').NotificationResponse | null) {
  if (!response) return;
  const id = response.notification.request.identifier;
  if (opened.has(id)) return;
  opened.add(id);
  const data = response.notification.request.content.data as { screen?: string; params?: Record<string, string> } | null;
  const screen = data?.screen as ScreenKey | undefined;
  if (screen && R[screen]) go(screen, data?.params && typeof data.params === 'object' ? data.params : undefined);
}

/**
 * Called once at the top of the app. `userId` is who is signed in, `ready` whether the screens can be moved between
 * (signed in, loaded, not about to be redirected).
 */
export function usePush(userId: string | undefined, ready: boolean) {
  useEffect(() => {
    if (userId) void register();
  }, [userId]);

  useEffect(() => {
    const N = userId && ready ? load() : null;
    if (!N) return;
    // The notification that started the app, then any pressed while it runs.
    try {
      open(N.getLastNotificationResponse());
      N.clearLastNotificationResponse();
    } catch {
      // Nothing started the app.
    }
    const listening = N.addNotificationResponseReceivedListener(open);
    return () => listening.remove();
  }, [userId, ready]);
}
