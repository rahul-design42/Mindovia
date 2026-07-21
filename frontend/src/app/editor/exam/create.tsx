import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, Modal } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { colors, typography, borderRadii, spacing, shadows } from '../../../theme';
import api from '../../../services/api';

export default function CreateExamScreen() {
  const router = useRouter();
  const { institutionId } = useLocalSearchParams();
  
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    category: 'Practice',
    durationMinutes: '120',
    passingMarks: '33',
    rules: [] as string[],
    language: 'English',
  });
  
  const [currentRule, setCurrentRule] = useState('');

  const handleAddRule = () => {
    if (currentRule.trim()) {
      setFormData({ ...formData, rules: [...formData.rules, currentRule.trim()] });
      setCurrentRule('');
    }
  };

  const handleRemoveRule = (index: number) => {
    const updatedRules = [...formData.rules];
    updatedRules.splice(index, 1);
    setFormData({ ...formData, rules: updatedRules });
  };

  const categories = ['Practice', 'Mock Test', 'Previous Year Paper', 'Custom'];

  const handleImportClick = () => {
    router.push({
      pathname: '/editor/exam/import-pdf',
      params: { 
        title: formData.title.trim(),
        category: formData.category,
        durationMinutes: formData.durationMinutes || '120',
        rules: JSON.stringify(formData.rules),
        language: formData.language,
        institutionId: institutionId || ''
      }
    });
  };

  const handleImportJsonClick = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const file = result.assets[0];
      setLoading(true);

      let textContent = '';
      
      if (file.file) {
        textContent = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve(e.target?.result as string);
          reader.onerror = (e) => reject(e);
          reader.readAsText(file.file!);
        });
      } else {
        const response = await fetch(file.uri);
        textContent = await response.text();
      }

      const parsedData = JSON.parse(textContent);

      const res = await api.post('/drafts', {
        title: parsedData.exam?.title || formData.title || 'Imported JSON Exam',
        category: formData.category,
        durationMinutes: parsedData.exam?.durationMinutes || parseInt(formData.durationMinutes) || 120,
        totalMarks: parsedData.exam?.totalMarks || 0,
        passingMarks: parseInt(formData.passingMarks) || 33,
        instructions: parsedData.exam?.instructions || formData.rules,
        language: formData.language,
        visibility: institutionId ? 'institution' : 'private',
        institutionId: institutionId || undefined,
        examData: parsedData
      });

      const draft = res.data.data;
      router.replace(`/editor/exam/${draft._id}` as any);
    } catch (err: any) {
      console.error('Import JSON Error:', err);
      setErrorMsg(err.response?.data?.message || 'Failed to import JSON exam. Ensure the file is a valid exam JSON.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!formData.title.trim()) {
      setErrorMsg('Exam Title is required');
      return;
    }
    
    if (!formData.durationMinutes || parseInt(formData.durationMinutes) <= 0) {
      setErrorMsg('Duration is required and must be greater than 0');
      return;
    }

    try {
      setLoading(true);
      const res = await api.post('/drafts', {
        title: formData.title,
        category: formData.category,
        durationMinutes: parseInt(formData.durationMinutes) || 120,
        totalMarks: 0,
        passingMarks: parseInt(formData.passingMarks) || 33,
        instructions: formData.rules,
        language: formData.language,
        visibility: institutionId ? 'institution' : 'private',
        institutionId: institutionId || undefined,
        examData: {
          schemaVersion: "1.0",
          exam: {
            title: formData.title,
            durationMinutes: parseInt(formData.durationMinutes) || 120,
            totalMarks: 0,
            totalQuestions: 0,
            instructions: formData.rules
          },
          sections: []
        }
      });
      
      const draft = res.data.data;
      router.replace(`/editor/exam/${draft._id}` as any);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to create exam draft');
    } finally {
      setLoading(false);
    }
  };

  const renderErrorModal = () => (
    <Modal visible={!!errorMsg} transparent animationType="fade">
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
        <View style={{ backgroundColor: '#fff', borderRadius: 16, padding: 24, width: '100%', maxWidth: 400, alignItems: 'center' }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#fee2e2', justifyContent: 'center', alignItems: 'center', marginBottom: 16 }}>
            <MaterialCommunityIcons name="alert" size={24} color="#ef4444" />
          </View>
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#1f2937', marginBottom: 8 }}>Action Required</Text>
          <Text style={{ fontSize: 14, color: '#4b5563', textAlign: 'center', marginBottom: 24 }}>{errorMsg}</Text>
          <TouchableOpacity 
            style={{ backgroundColor: '#ef4444', paddingVertical: 12, paddingHorizontal: 24, borderRadius: 8, width: '100%', alignItems: 'center' }}
            onPress={() => setErrorMsg(null)}
          >
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>Understood</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  return (
    <SafeAreaView style={styles.container}>
      {renderErrorModal()}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Create New Exam</Text>
      </View>

      <KeyboardAwareScrollView 
        style={{ flex: 1 }} 
        contentContainerStyle={styles.content}
        enableOnAndroid={true}
        extraScrollHeight={80}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.formGroup}>
          <Text style={styles.label}>Exam Title *</Text>
          <TextInput 
            style={styles.input} 
            placeholder="e.g., UPSC Prelims 2024 Mock" 
            value={formData.title} 
            onChangeText={(t) => setFormData({...formData, title: t})} 
          />
        </View>



        <View style={styles.formGroup}>
          <Text style={styles.label}>Category</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillContainer}>
            {categories.map(cat => (
              <TouchableOpacity 
                key={cat} 
                style={[styles.pill, formData.category === cat && styles.pillActive]}
                onPress={() => setFormData({...formData, category: cat})}
              >
                <Text style={[styles.pillText, formData.category === cat && styles.pillTextActive]}>{cat}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Duration (mins) *</Text>
          <TextInput 
            style={styles.input} 
            keyboardType="numeric" 
            value={formData.durationMinutes} 
            onChangeText={(t) => setFormData({...formData, durationMinutes: t})} 
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Rules & Regulations</Text>
          <Text style={styles.caption}>Add specific instructions for this exam</Text>
          
          <View style={{ flexDirection: 'row', marginTop: 8 }}>
            <TextInput 
              style={[styles.input, { flex: 1, marginRight: 8 }]} 
              placeholder="e.g. Calculators are not allowed." 
              value={currentRule} 
              onChangeText={setCurrentRule} 
              onSubmitEditing={handleAddRule}
            />
            <TouchableOpacity 
              style={{ backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16, borderRadius: borderRadii.m }} 
              onPress={handleAddRule}
            >
              <Text style={{ color: '#fff', fontWeight: '700' }}>Add</Text>
            </TouchableOpacity>
          </View>

          {formData.rules.length > 0 && (
            <View style={{ marginTop: 12, backgroundColor: '#fff', borderRadius: borderRadii.m, borderWidth: 1, borderColor: colors.border, padding: 8 }}>
              {formData.rules.map((rule, idx) => (
                <View key={idx} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: idx === formData.rules.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary, marginRight: 8, marginLeft: 4 }} />
                  <Text style={{ flex: 1, ...typography.caption, color: colors.textPrimary }}>{rule}</Text>
                  <TouchableOpacity onPress={() => handleRemoveRule(idx)} style={{ padding: 4 }}>
                    <MaterialCommunityIcons name="close-circle-outline" size={18} color={colors.error} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </View>

        <TouchableOpacity style={styles.importPdfBtn} onPress={handleImportClick} disabled={loading}>
          <MaterialCommunityIcons name="file-pdf-box" size={18} color="#6b21a8" style={{marginRight: 6}} />
          <Text style={styles.importPdfBtnText}>Import Exam from PDF</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.importPdfBtn, { borderColor: '#059669', backgroundColor: '#ecfdf5' }]} onPress={handleImportJsonClick} disabled={loading}>
          <MaterialCommunityIcons name="code-json" size={18} color="#059669" style={{marginRight: 6}} />
          <Text style={[styles.importPdfBtnText, { color: '#059669' }]}>Import Exam from JSON</Text>
        </TouchableOpacity>

        <View style={{ height: 20 }} />
      </KeyboardAwareScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.createBtn} onPress={handleCreate} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.createBtnText}>Create Draft & Continue</Text>}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { flexDirection: 'row', alignItems: 'center', padding: spacing.l, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { marginRight: spacing.m },
  headerTitle: { ...typography.h4, fontWeight: '800', color: colors.primaryDark },
  content: { padding: spacing.l },
  formGroup: { marginBottom: spacing.l },
  label: { ...typography.caption, fontWeight: '700', color: colors.textPrimary, marginBottom: 8 },
  caption: { fontSize: 12, color: colors.textSecondary },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: borderRadii.m, paddingHorizontal: spacing.m, paddingVertical: spacing.s, ...typography.body, color: colors.textPrimary },
  pillContainer: { flexDirection: 'row' },
  pill: { paddingHorizontal: spacing.m, paddingVertical: spacing.xs, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, marginRight: spacing.s },
  pillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  pillText: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  pillTextActive: { color: '#fff' },
  footer: { padding: spacing.l, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: colors.border },
  createBtn: { backgroundColor: colors.primary, padding: spacing.m, borderRadius: borderRadii.m, alignItems: 'center' },
  createBtnText: { color: '#fff', ...typography.body, fontWeight: '700' },
  importPdfBtn: { backgroundColor: '#f3e8ff', borderWidth: 1, borderColor: '#d8b4fe', paddingHorizontal: spacing.m, paddingVertical: spacing.s, borderRadius: borderRadii.m, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', alignSelf: 'flex-start', marginTop: spacing.m },
  importPdfBtnText: { color: '#6b21a8', ...typography.caption, fontWeight: '700' }
});
