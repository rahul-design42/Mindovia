import React, { useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import { TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { useAuth } from '../../context/AuthContext';

export default function AdminLayout() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    // The tab bar hides this section from non-admins, but Expo Router screens are
    // still reachable by direct URL (especially on the web build) — guard here too.
    if (!loading && user?.globalRole !== 'Platform Admin') {
      router.replace('/(tabs)');
    }
  }, [loading, user, router]);

  if (loading || user?.globalRole !== 'Platform Admin') {
    return null;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerStyle: {
          backgroundColor: '#03045e',
        },
        headerTintColor: '#fff',
        headerTitleStyle: {
          fontWeight: '800',
        },
        headerLeft: () => (
          <TouchableOpacity onPress={() => router.replace('/(tabs)/profile')} style={{ marginLeft: 16 }}>
            <MaterialCommunityIcons name="exit-to-app" size={24} color="#fff" />
          </TouchableOpacity>
        ),
      }}
    >
      <Stack.Screen 
        name="index" 
        options={{ 
          title: 'Admin Dashboard',
        }} 
      />
    </Stack>
  );
}
