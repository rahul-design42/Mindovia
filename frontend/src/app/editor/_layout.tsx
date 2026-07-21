import React from 'react';
import { Stack } from 'expo-router';
import { ExamEditorProvider } from '../../context/ExamEditorContext';

export default function EditorLayout() {
  return (
    <ExamEditorProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </ExamEditorProvider>
  );
}
