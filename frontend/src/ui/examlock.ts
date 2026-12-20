import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

type Native = { isPinned: () => boolean; lock: () => Promise<boolean>; unlock: () => Promise<boolean> };

// The module is in frontend/modules/exam-lock. It exists only in the app built for Android:
// not in Expo Go, not on iPhone, not in a browser. There, leaving the exam is only counted.
const native = Platform.OS === 'android' ? requireOptionalNativeModule<Native>('ExamLock') : null;

/** Pins the app to the screen for the length of an exam, where the phone allows it. */
export const examLock = {
  available: !!native,
  isPinned: () => !!native?.isPinned(),
  lock: () => native?.lock().catch(() => false) ?? Promise.resolve(false),
  unlock: () => native?.unlock().catch(() => false) ?? Promise.resolve(false),
};
