import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { API_URL } from '@/services/api';
import { storage } from '@/services/storage';

/*
 * When the app itself fails on someone's device, a short report goes to the server, where platform admins read it
 * (Error reports). Only faults in the app: a refused request or a lost connection is not one.
 * Nothing is sent while developing, and never more than a few from one run of the app.
 */

export const APP_VERSION: string = Constants.expoConfig?.version ?? '';
const MOST = 8;
const seen = new Set<string>();
let where = '';
/** The screen the person is on, sent with a report. */
export const setWhere = (path: string) => {
  where = path;
};

export function reportError(error: unknown) {
  const e = error as { message?: unknown; stack?: unknown; isAxiosError?: boolean } | undefined;
  const message = String(e?.message ?? error ?? '').slice(0, 500);
  if (__DEV__ || !message || e?.isAxiosError || seen.size >= MOST || seen.has(message)) return;
  seen.add(message);
  storage
    .get('token')
    .catch(() => null)
    .then((token) =>
      // Sent plainly, outside the app's usual request path, so a failure here can never cause another report.
      fetch(`${API_URL}/errors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({
          message,
          stack: String(e?.stack ?? '').slice(0, 6000),
          where,
          platform: `${Platform.OS} ${Platform.Version ?? ''}`.trim(),
          version: APP_VERSION,
        }),
      }),
    )
    .catch(() => {});
}

let watching = false;
/** Catches what no screen caught: called once when the app starts. */
export function watchErrors() {
  if (watching) return;
  watching = true;
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') return;
    window.addEventListener('error', (event) => reportError(event.error ?? event.message));
    window.addEventListener('unhandledrejection', (event) => reportError(event.reason));
    return;
  }
  const utils = (
    globalThis as { ErrorUtils?: { getGlobalHandler?: () => unknown; setGlobalHandler?: (h: (e: unknown, fatal?: boolean) => void) => void } }
  ).ErrorUtils;
  const before = utils?.getGlobalHandler?.() as ((e: unknown, fatal?: boolean) => void) | undefined;
  utils?.setGlobalHandler?.((e, fatal) => {
    reportError(e);
    before?.(e, fatal);
  });
}
