import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { colors, typography, borderRadii } from '../../theme';
import api from '../../services/api';
import katex from 'katex';

export default function ImportExamScreen() {
  const router = useRouter();
  const [jsonString, setJsonString] = useState<string | null>(null);
  const [preview, setPreview] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const handleSelectFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'application/json' });
      if (result.canceled) return;
      
      const file = result.assets[0];
      let content = '';
      
      if (file.file) {
        // For web: use FileReader
        content = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve(e.target?.result as string);
          reader.onerror = (e) => reject(e);
          reader.readAsText(file.file as any);
        });
      } else {
        // For native: workaround for Android "Location isn't readable" bug
        try {
          const response = await fetch(file.uri);
          content = await response.text();
        } catch (fetchError) {
          content = await FileSystem.readAsStringAsync(file.uri);
        }
      }
      
      // Try to parse locally first to ensure it's JSON
      let parsedJson;
      try {
        parsedJson = JSON.parse(content);
      } catch (e: any) {
        console.log('JSON Parse Error:', e.message);
        Alert.alert('Invalid Format', `Not a valid JSON.\nError: ${e.message}\nPreview: ${content.substring(0, 50)}`);
        return;
      }

      // Auto-convert legacy JSON to Banani Schema
      if (!parsedJson.schemaVersion && parsedJson.sections) {
        let totalQ = 0;
        const converted = {
          schemaVersion: "1.0",
          exam: {
            title: parsedJson.title || "Untitled Exam",
            durationMinutes: 120,
            totalMarks: parsedJson.totalMarks || 200,
            totalQuestions: 0
          },
          sections: parsedJson.sections.map((sec: any, sIdx: number) => {
            const newSec = {
              sectionId: `sec-${sIdx + 1}`,
              title: sec.name || `Section ${sIdx + 1}`,
              questionType: "mcq",
              questions: [] as any[]
            };
            sec.questions?.forEach((q: any) => {
              totalQ++;
              const newOptions: any = {};
              let correctKey = 'A';
              const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
              if (Array.isArray(q.options)) {
                q.options.forEach((opt: string, i: number) => {
                  newOptions[labels[i]] = opt;
                  if (opt === q.answer) correctKey = labels[i];
                });
              }
              newSec.questions.push({
                questionId: `q-${q.id || totalQ}`,
                questionNumber: totalQ,
                questionText: q.question,
                questionType: "mcq",
                options: newOptions,
                correctAnswer: correctKey,
                marks: q.marks || 0
              });
            });
            return newSec;
          })
        };
        converted.exam.totalQuestions = totalQ;
        content = JSON.stringify(converted);
      }

      setJsonString(content);
      validatePreview(content);
    } catch (e: any) {
      console.error(e);
      Alert.alert('Error', `Failed to read file: ${e.message}`);
    }
  };

  const validatePreview = async (dataStr: string) => {
    setLoading(true);
    try {
      const parsedData = JSON.parse(dataStr);
      
      // Math validation
      let mathError = null;
      const checkMath = (text: string, qNum: any) => {
        if (!text) return null;
        const regex = /\$\$([\s\S]+?)\$\$|\$([\s\S]+?)\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)/g;
        let match;
        while ((match = regex.exec(text)) !== null) {
          const mathExp = match[1] || match[2] || match[3] || match[4];
          if (mathExp) {
            try {
              katex.renderToString(mathExp, { throwOnError: true });
            } catch (err: any) {
              return `Question ${qNum} contains an invalid LaTeX expression.\n\nError: ${err.message}`;
            }
          }
        }
        return null;
      };

      if (parsedData.sections) {
        for (const sec of parsedData.sections) {
          if (sec.questions) {
            for (const q of sec.questions) {
              const qNum = q.questionNumber || q.id || '?';
              mathError = checkMath(q.questionText, qNum);
              if (mathError) break;
              if (q.options) {
                for (const key of Object.keys(q.options)) {
                  mathError = checkMath(q.options[key], qNum);
                  if (mathError) break;
                }
              }
              if (mathError) break;
              if (q.explanation) {
                mathError = checkMath(q.explanation, qNum);
                if (mathError) break;
              }
            }
          }
          if (mathError) break;
        }
      }

      if (mathError) {
        Alert.alert('LaTeX Validation Error', mathError);
        setJsonString(null);
        setLoading(false);
        return;
      }

      const res = await api.post('/upsc/exams/import/preview', { jsonData: dataStr });
      setPreview(res.data.data);
    } catch (e: any) {
      const errMsg = e.response?.data?.message || 'Failed to validate JSON.';
      Alert.alert('Validation Error', errMsg);
      setJsonString(null);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!jsonString) return;
    setLoading(true);
    try {
      await api.post('/upsc/exams/import', { jsonData: jsonString });
      Alert.alert('Success', 'Exam imported successfully!', [
        { text: 'OK', onPress: () => router.replace('/(tabs)/admin') }
      ]);
    } catch (e: any) {
      const errMsg = e.response?.data?.message || 'Import failed.';
      Alert.alert('Import Error', errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Import JSON Exam</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {!preview ? (
          <View style={styles.uploadState}>
            <MaterialCommunityIcons name="code-json" size={64} color={colors.primary} style={{ marginBottom: 16 }} />
            <Text style={styles.infoText}>Upload a standardized Banani JSON exam file to instantly create a multi-section exam.</Text>
            
            <TouchableOpacity style={styles.uploadBtn} onPress={handleSelectFile} disabled={loading}>
              {loading ? <ActivityIndicator color="#fff" /> : (
                <>
                  <MaterialCommunityIcons name="upload" size={20} color="#fff" />
                  <Text style={styles.uploadBtnText}>Select JSON File</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.previewState}>
            <View style={styles.successBanner}>
              <MaterialCommunityIcons name="check-circle" size={20} color="#2e7d32" />
              <Text style={styles.successText}>JSON Validated Successfully</Text>
            </View>

            <Text style={styles.sectionTitle}>Exam Preview</Text>
            
            <View style={styles.previewCard}>
              <Text style={styles.previewTitle}>{preview.title}</Text>
              
              <View style={styles.metaGrid}>
                <View style={styles.metaItem}>
                  <Text style={styles.metaLabel}>Duration</Text>
                  <Text style={styles.metaValue}>{preview.durationMinutes} min</Text>
                </View>
                <View style={styles.metaItem}>
                  <Text style={styles.metaLabel}>Total Marks</Text>
                  <Text style={styles.metaValue}>{preview.totalMarks}</Text>
                </View>
                <View style={styles.metaItem}>
                  <Text style={styles.metaLabel}>Questions</Text>
                  <Text style={styles.metaValue}>{preview.totalQuestions}</Text>
                </View>
                <View style={styles.metaItem}>
                  <Text style={styles.metaLabel}>Sections</Text>
                  <Text style={styles.metaValue}>{preview.sectionsCount}</Text>
                </View>
              </View>

              <Text style={styles.subTitle}>Sections</Text>
              {preview.sections.map((sec: any, idx: number) => (
                <View key={idx} style={styles.sectionItem}>
                  <Text style={styles.secTitle}>{sec.title}</Text>
                  <Text style={styles.secMeta}>{sec.questionCount} Questions</Text>
                </View>
              ))}
            </View>

            <View style={styles.actions}>
              <TouchableOpacity style={[styles.actionBtn, styles.cancelBtn]} onPress={() => setPreview(null)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionBtn} onPress={handleConfirmImport} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.uploadBtnText}>Confirm & Import</Text>}
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 20, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { marginRight: 16 },
  headerTitle: { ...typography.h3, fontWeight: '800', color: colors.textPrimary },
  content: { padding: 20 },
  uploadState: { alignItems: 'center', justifyContent: 'center', marginTop: 60, padding: 20, backgroundColor: '#fff', borderRadius: borderRadii.l },
  infoText: { textAlign: 'center', color: colors.textSecondary, marginBottom: 24, fontSize: 16 },
  uploadBtn: { flexDirection: 'row', backgroundColor: colors.primaryDark, padding: 16, borderRadius: borderRadii.m, alignItems: 'center', justifyContent: 'center', width: '100%' },
  uploadBtnText: { color: '#fff', fontWeight: '700', fontSize: 16, marginLeft: 8 },
  previewState: { flex: 1 },
  successBanner: { flexDirection: 'row', backgroundColor: '#e8f5e9', padding: 12, borderRadius: borderRadii.s, alignItems: 'center', marginBottom: 20 },
  successText: { color: '#2e7d32', fontWeight: '600', marginLeft: 8 },
  sectionTitle: { ...typography.h4, fontWeight: '700', marginBottom: 12 },
  previewCard: { backgroundColor: '#fff', padding: 16, borderRadius: borderRadii.m, marginBottom: 24 },
  previewTitle: { ...typography.h3, color: colors.primary, marginBottom: 16 },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 16 },
  metaItem: { width: '48%', backgroundColor: '#f5f5f5', padding: 12, borderRadius: borderRadii.s, marginBottom: 8 },
  metaLabel: { fontSize: 12, color: colors.textSecondary },
  metaValue: { fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginTop: 4 },
  subTitle: { fontWeight: '700', fontSize: 16, marginTop: 8, marginBottom: 8 },
  sectionItem: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#eee' },
  secTitle: { fontWeight: '600', fontSize: 14 },
  secMeta: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  actions: { flexDirection: 'row', justifyContent: 'space-between' },
  actionBtn: { flex: 1, padding: 16, borderRadius: borderRadii.m, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  cancelBtn: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, marginRight: 12 },
  cancelText: { color: colors.textPrimary, fontWeight: '600', fontSize: 16 }
});
