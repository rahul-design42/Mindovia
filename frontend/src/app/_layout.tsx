import React, { useEffect, Component, ReactNode } from 'react';
import { View, Text, StyleSheet, NativeModules } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { AuthProvider, useAuth } from '../context/AuthContext';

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

function RootLayoutNav() {
  const { loading } = useAuth();

  useEffect(() => {
    // Hide splash screen immediately when auth finishes loading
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
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}

function SafeKeyboardProvider({ children }: { children: ReactNode }) {
  const isKeyboardControllerAvailable = !!NativeModules.KeyboardController;
  if (isKeyboardControllerAvailable) {
    return <KeyboardProvider>{children}</KeyboardProvider>;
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
      <SafeKeyboardProvider>
        <AuthProvider>
          <RootLayoutNav />
        </AuthProvider>
      </SafeKeyboardProvider>
    </RootErrorBoundary>
  );
}

const styles = StyleSheet.create({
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
