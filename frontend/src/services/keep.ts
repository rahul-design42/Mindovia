import AsyncStorage from '@react-native-async-storage/async-storage';

/*
 * Things kept on the device that are too large for, or do not belong in, the keychain (`storage.ts`): now the unsent
 * answers of a running exam, one entry per attempt.
 */
const PREFIX = 'mindovia.unsent.';
const OLD = 30 * 86_400_000;

export const unsentOf = (attemptId: string) => ({
  read: () => AsyncStorage.getItem(PREFIX + attemptId),
  write: (value: string | null) => (value === null ? AsyncStorage.removeItem(PREFIX + attemptId) : AsyncStorage.setItem(PREFIX + attemptId, value)),
});

/** Forgets exams that were never opened again. */
export async function dropOldUnsent() {
  try {
    for (const key of (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX))) {
      const at = JSON.parse((await AsyncStorage.getItem(key)) ?? '{}')?.at;
      if (!at || Date.now() - at > OLD) await AsyncStorage.removeItem(key);
    }
  } catch {
    // Tried again the next time an exam is opened.
  }
}
