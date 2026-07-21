import React from 'react';
import { Stack } from 'expo-router';

export default function TestLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="instructions" />
      <Stack.Screen name="attempt" />
      <Stack.Screen name="result" />
      <Stack.Screen name="review" />
    </Stack>
  );
}
