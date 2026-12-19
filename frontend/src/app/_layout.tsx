import React, { useEffect, Component, ReactNode } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Stack, usePathname, useRouter, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import {
  useFonts,
  Baloo2_500Medium,
  Baloo2_600SemiBold,
  Baloo2_700Bold,
  Baloo2_800ExtraBold,
} from '@expo-google-fonts/baloo-2';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { hasKeyboardLibrary } from '../ui/keyboard';
import { homeFor, R } from '../ui/routes';
import type { User } from '../types';

// What shows behind the status bar and the navigation bar, and for a moment while screens change.
SystemUI.setBackgroundColorAsync('#FFF4D6').catch(() => {});

// Instruct splash screen to stay visible until explicit hideAsync call
SplashScreen.preventAutoHideAsync().catch(() => {});

class RootErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; error: Error | null }> {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error) {
    console.error('Root Layout Error:', error);
    SplashScreen.hideAsync().catch(() => {});
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Something went wrong</Text>
          <Text style={styles.errorMessage}>{this.state.error?.message}</Text>
        </View>
      );
    }
    return this.props.children;
  }
}

/** Where the person should be instead of `path`, or null when they may stay. */
function redirectFor(path: string, user: User | null): string | null {
  const opening = path === '/' || (path.startsWith('/ui/auth/') && path !== R.restoreAccount);
  if (!user) return opening ? null : R.welcome;
  if (user.deletionStatus === 'Pending Deletion') return path === R.restoreAccount ? null : R.restoreAccount;
  const home = R[homeFor(user.globalRole)];
  if (opening || path === R.restoreAccount) return home;
  if (path.startsWith('/ui/admin/') && user.globalRole !== 'Platform Admin') return home;
  // Screens from before the redesign still hold sample data, so they cannot be opened.
  if (path !== '/ui' && !path.startsWith('/ui/')) return home;
  return null;
}

function RootLayoutNav() {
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

  const target = authLoading ? null : redirectFor(path, user);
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
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
      </Stack>
      {loading || target ? <View style={styles.cover} /> : null}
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
            <RootLayoutNav />
          </AuthProvider>
        </SafeKeyboardProvider>
      </GestureHandlerRootView>
    </RootErrorBoundary>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  root: { flex: 1, backgroundColor: '#FFF4D6' },
  cover: { ...StyleSheet.absoluteFill, backgroundColor: '#FFF4D6' },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#121212',
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ff4d4f',
    marginBottom: 12,
  },
  errorMessage: {
    fontSize: 14,
    color: '#cccccc',
    textAlign: 'center',
  },
});
