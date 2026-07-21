import React from 'react';
import { Stack, useRouter } from 'expo-router';
import { TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../theme';

export default function AdminLayout() {
  const router = useRouter();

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
