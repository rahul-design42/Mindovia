import React, { useEffect, useState, Component, ReactNode } from 'react';
import { Pressable, View, Text, StyleSheet } from 'react-native';
import { Stack, usePathname, useRouter, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useFonts, Baloo2_500Medium, Baloo2_600SemiBold, Baloo2_700Bold, Baloo2_800ExtraBold } from '@expo-google-fonts/baloo-2';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { reportError, setWhere, watchErrors } from '../ui/errors';
import { Gate, StatusProvider } from '../ui/gate';
import { hasKeyboardLibrary } from '../ui/keyboard';
import { LiveProvider } from '../ui/live';
import { Sketching } from '../ui/logo';
import { usePush } from '../ui/push';
import { UpdatePrompt } from '../ui/update';
import { homeFor, R } from '../ui/routes';
import { Frame } from '../ui/web/frame';
import { useStarted, web } from '../ui/wide';
import type { User } from '../types';

// What shows behind the status bar and the navigation bar, and for a moment while screens change.
SystemUI.setBackgroundColorAsync('#FFF4D6').catch(() => {});

// Faults that no screen catches are reported to the server.
watchErrors();

// Instruct splash screen to stay visible until explicit hideAsync call
SplashScreen.preventAutoHideAsync().catch(() => {});

/** The last line of defence: a screen that failed while drawing. The fault is reported, and the person can carry on. */
class RootErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error('Root Layout Error:', error);
    reportError(error);
    SplashScreen.hideAsync().catch(() => {});
  }

  render() {
    if (!this.state.failed) return this.props.children;
    // Plain parts only: the app's own fonts and components may be what failed.
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorTitle}>Something went wrong</Text>
        <Text style={styles.errorMessage}>We have been told about it. Please try again.</Text>
        <Pressable accessibilityRole="button" onPress={() => this.setState({ failed: false })} style={styles.errorButton}>
          <Text style={styles.errorButtonText}>Try again</Text>
        </Pressable>
      </View>
    );
  }
}

/** Where the person should be instead of `path`, or null when they may stay. */
function redirectFor(path: string, user: User | null): string | null {
  const opening = path === '/' || (path.startsWith('/ui/auth/') && path !== R.restoreAccount);
  if (!user) return opening ? null : R.welcome;
  if (user.deletionStatus === 'Pending Deletion') return path === R.restoreAccount ? null : R.restoreAccount;
  // A student whose date of birth is not known is asked for it before anything else.
  if (['Student', 'User'].includes(user.globalRole ?? '') && !user.birthDate) return path === R.age ? null : R.age;
  const home = R[homeFor(user.globalRole)];
  if (opening || path === R.restoreAccount) return home;
  if (path.startsWith('/ui/admin/') && user.globalRole !== 'Platform Admin') return home;
  // Every screen is under /ui.
  if (!path.startsWith('/ui/')) return home;
  return null;
}

/** What anybody may open. Only these are drawn ahead of time for the web: the others depend on who is signed in and on what stands after the ? in the address. */
const OPEN_PAGES: string[] = [R.welcome, R.signIn, R.signUp];

function RootLayoutNav() {
  const started = useStarted();
  const { loading: authLoading, user } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const [fontsLoaded, fontError] = useFonts({
    Baloo2_500Medium,
    Baloo2_600SemiBold,
    Baloo2_700Bold,
    Baloo2_800ExtraBold,
  });
  const loading = authLoading || (!fontsLoaded && !fontError);

  // In a browser a page can be opened by its address. Who has to sign in first is taken there afterwards. Once
  // somebody has been inside it is forgotten: after signing out, the next person may be somebody else.
  const [asked, setAsked] = useState(() => (web && typeof window !== 'undefined' ? window.location.pathname + window.location.search : null));
  let target = authLoading ? null : redirectFor(path, user);
  if (asked && user && target && path + (web ? window.location.search : '') !== asked && !redirectFor(asked.split('?')[0], user)) target = asked;
  if (asked && user && !authLoading && !target) setAsked(null);
  usePush(user?._id, !loading && !target && !!user);
  useEffect(() => setWhere(path), [path]);
  useEffect(() => {
    if (target) router.replace(target as Href);
  }, [target, router]);

  useEffect(() => {
    // Hide splash screen immediately when auth and fonts finish loading
    if (!loading) {
      SplashScreen.hideAsync().catch(() => {});
    }

    // Fail-safe: Always hide splash screen after 1000ms max
    const timer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => {});
    }, 1000);

    return () => clearTimeout(timer);
  }, [loading]);

  return (
    <View style={styles.fill}>
      <Frame ready={!loading && !target}>
        {started || OPEN_PAGES.includes(path) ? (
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
          </Stack>
        ) : null}
      </Frame>
      {loading || target ? <View style={styles.cover}>
          <Sketching size={110} />
        </View> : <Gate />}
    </View>
  );
}

function SafeKeyboardProvider({ children }: { children: ReactNode }) {
  if (hasKeyboardLibrary) {
    // The app draws behind the status bar and the navigation bar itself. Without these two the keyboard
    // library keeps the app out of both, and the phone's own white shows there.
    return (
      <KeyboardProvider statusBarTranslucent navigationBarTranslucent>
        {children}
      </KeyboardProvider>
    );
  }
  return <>{children}</>;
}

export default function RootLayout() {
  useEffect(() => {
    // Top-level fallback hide
    const timer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, []);

  return (
    <RootErrorBoundary>
      {/* Needed by anything that is dragged, such as reordering in the exam editor. */}
      <GestureHandlerRootView style={styles.root}>
        <SafeKeyboardProvider>
          <AuthProvider>
            <StatusProvider>
              <LiveProvider>
                <RootLayoutNav />
                <UpdatePrompt />
              </LiveProvider>
            </StatusProvider>
          </AuthProvider>
        </SafeKeyboardProvider>
      </GestureHandlerRootView>
    </RootErrorBoundary>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  root: { flex: 1, backgroundColor: '#FFF4D6' },
  cover: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF4D6' },
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#FFF4D6' },
  errorTitle: { fontSize: 24, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 10, textAlign: 'center' },
  errorMessage: { fontSize: 16, lineHeight: 23, color: '#4A4436', textAlign: 'center', marginBottom: 22 },
  errorButton: { minHeight: 50, paddingHorizontal: 28, borderRadius: 14, backgroundColor: '#1A1A1A', alignItems: 'center', justifyContent: 'center' },
  errorButtonText: { fontSize: 17, fontWeight: 'bold', color: '#FFFFFF' },
});
