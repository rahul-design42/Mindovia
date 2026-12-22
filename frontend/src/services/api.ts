import axios from 'axios';

import { storage } from './storage';

export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://mindovia.onrender.com/api';
/** The server's own address, where the public pages (privacy, terms) live. */
export const SITE = API_URL.replace(/\/api\/?$/, '');

// The free server sleeps when nobody uses it and can take close to a minute to wake.
const api = axios.create({ baseURL: API_URL, timeout: 70000, headers: { 'Content-Type': 'application/json' } });

// In-memory copy of the bearer token so every request does not wait on SecureStore/Keystore.
let cachedToken: string | null | undefined;
export const setAuthToken = (token: string | null) => {
  cachedToken = token;
};
const readToken = async () => {
  if (cachedToken !== undefined) return cachedToken;
  cachedToken = await storage.get('token');
  return cachedToken;
};

// Lightweight in-memory GET cache (stale-while-revalidate) shared by useLoad and AuthContext without require cycles.
export type CachedResponse = { data: unknown; viewing: boolean };
const MAX_CACHE = 150;
const responseCache = new Map<string, CachedResponse>();
export const skipCache = (path: string) => /^\/exams\/attempts\/[^/]+(\/|$)/.test(path) || path.startsWith('/auth/');
export const getCached = (path: string) => (skipCache(path) ? undefined : responseCache.get(path));
export const setCached = (path: string, entry: CachedResponse) => {
  if (skipCache(path)) return;
  responseCache.delete(path);
  responseCache.set(path, entry);
  if (responseCache.size > MAX_CACHE) {
    const oldest = responseCache.keys().next().value;
    if (oldest !== undefined) responseCache.delete(oldest);
  }
};
export const clearCache = () => {
  responseCache.clear();
};

api.interceptors.request.use(async (config) => {
  const token = await readToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// AuthContext registers a handler, so that a session ended elsewhere also signs this device out.
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (handler: (() => void) | null) => {
  onUnauthorized = handler;
};

let onMaintenance: (() => void) | null = null;
/** Called when the server answers that the app is closed for maintenance. */
export const setMaintenanceHandler = (handler: (() => void) | null) => {
  onMaintenance = handler;
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    // Only when this same session was refused: a wrong password on the sign-in screen is also a 401.
    const sent = String(error.config?.headers?.Authorization ?? '').replace('Bearer ', '');
    if (error.response?.status === 401 && sent && sent === (await readToken())) onUnauthorized?.();
    // The app was closed for maintenance while it was open.
    if (error.response?.status === 503 && error.response.data?.maintenance) onMaintenance?.();
    return Promise.reject(error);
  },
);

/** A message that can be shown to the person. */
export const errorText = (error: any): string =>
  error?.response?.data?.message ||
  (error?.response ? 'Something went wrong. Please try again.' : 'Cannot reach Mindoviaa. Check your internet and try again.');

export default api;
