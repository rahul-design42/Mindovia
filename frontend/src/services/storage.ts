import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Phones keep the sign-in in the system keychain. Browsers have none, so localStorage is used there.
const web = Platform.OS === 'web';
const local = () => (typeof window === 'undefined' ? null : window.localStorage);

export const storage = {
  get: async (key: string) => (web ? (local()?.getItem(key) ?? null) : SecureStore.getItemAsync(key)),
  set: async (key: string, value: string) => (web ? local()?.setItem(key, value) : SecureStore.setItemAsync(key, value)),
  remove: async (key: string) => (web ? local()?.removeItem(key) : SecureStore.deleteItemAsync(key)),
};
