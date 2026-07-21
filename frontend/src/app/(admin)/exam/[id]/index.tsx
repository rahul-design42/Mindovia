import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, TextInput, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii } from '../../../../theme';
import api from '../../../../services/api';

export default function AdminExamPreviewScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();

  const [exam, setExam] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [editingTitle, setEditingTitle] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  
  const [editingSubject, setEditingSubject] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  
  const [savingField, setSavingField] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const fetchExam = async () => {
        try {
          const res = await api.get(`/upsc/exams/${id}`);
          setExam(res.data.data);
          setNewTitle(res.data.data.title);
          setNewSubject(res.data.data.subject || '');
        } catch (err) {
          console.error(err);
        } finally {
          setLoading(false);
        }
      };
      if (id) fetchExam();
    }, [id])
  );

  const handleUpdateField = async (field: string, value: string) => {
    try {
      setSavingField(true);
      await api.put(`/upsc/exams/${id}`, { [field]: value });
      setExam((prev: any) => ({ ...prev, [field]: value }));
      if (field === 'title') setEditingTitle(false);
      if (field === 'subject') setEditingSubject(false);
    } catch (err) {
      console.error(err);
      Alert.alert('Error', `Failed to update ${field}`);
      if (field === 'title') { setNewTitle(exam.title); setEditingTitle(false); }
      if (field === 'subject') { setNewSubject(exam.subject || ''); setEditingSubject(false); }
    } finally {
      setSavingField(false);
    }
  };

  const handleToggleStatus = async () => {
    const newStatus = exam.status === 'published' ? 'draft' : 'published';
    Alert.alert(
      newStatus === 'published' ? 'Publish Exam' : 'Unpublish Exam',
      newStatus === 'published' ? 'This exam will become visible to all users. Continue?' : 'This will hide the exam from users. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Confirm', 
          onPress: async () => {
            try {
              setSavingField(true);
              await api.put(`/upsc/exams/${id}`, { status: newStatus });
              setExam((prev: any) => ({ ...prev, status: newStatus }));
            } catch(e) {
              Alert.alert('Error', 'Failed to change status');
            } finally {
              setSavingField(false);
            }
          }
        }
      ]
    );
  };

  const handleDeleteExam = () => {
    Alert.alert(
      'Delete Exam',
      `Are you sure you want to delete "${exam.title}"? This will also delete all associated sections, questions, and test attempts. This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            try {
              setSavingField(true);
              await api.delete(`/upsc/exams/${id}`);
              Alert.alert('Success', 'Exam deleted successfully');
              router.back();
            } catch (err: any) {
              console.error(err);
              Alert.alert('Error', err.response?.data?.message || 'Failed to delete exam');
              setSavingField(false);
            }
          }
        }
      ]
    );
  };

  if (loading || !exam) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

  const sections = exam.sections || [];
  const hasSections = sections.length > 0;
  // If exam has no sections, it might just have flat questions
  const flatQuestions = !hasSections && exam.questions ? exam.questions : [];

  const renderQuestion = (q: any, index: number) => {
    return (
      <TouchableOpacity 
        key={q._id || index} 
        style={styles.qCard}
        onPress={() => router.push(`/(admin)/exam/${id}/question/${q._id}`)}
      >
        <View style={styles.qHeader}>
          <Text style={styles.qNum}>Q{q.questionNumber || index + 1}</Text>
          <View style={[styles.qStatusBadge, q.status === 'published' ? {backgroundColor: '#e8f5e9'} : {}]}>
            <Text style={[styles.qStatusText, q.status === 'published' ? {color: colors.success} : {}]}>
              {q.status || 'Draft'}
            </Text>
          </View>
        </View>
        <Text style={styles.qText} numberOfLines={2}>{q.questionText}</Text>
        <View style={styles.qMetaRow}>
          <Text style={styles.qMetaText}>+{q.marks || 0} / -{q.negativeMarks || 0}</Text>
        </View>
        <View style={styles.editPrompt}>
          <MaterialCommunityIcons name="pencil-outline" size={16} color={colors.primary} />
          <Text style={styles.editPromptText}>Edit Question</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>Exam Preview</Text>
        <TouchableOpacity onPress={handleDeleteExam} disabled={savingField}>
          <MaterialCommunityIcons name="trash-can-outline" size={24} color={colors.error} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.examInfoCard}>
          <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12}}>
            <View style={{flex: 1, paddingRight: 12}}>
              {editingTitle ? (
                <View style={{flexDirection: 'row', alignItems: 'center', marginBottom: 4}}>
                  <TextInput
                    style={[styles.examTitle, {flex: 1, backgroundColor: 'rgba(255,255,255,0.2)', padding: 4, borderRadius: 4}]}
                    value={newTitle}
                    onChangeText={setNewTitle}
                    autoFocus
                  />
                  <TouchableOpacity onPress={() => handleUpdateField('title', newTitle)} style={{marginLeft: 8}} disabled={savingField}>
                    {savingField ? <ActivityIndicator size="small" color="#fff" /> : <MaterialCommunityIcons name="check" size={24} color="#fff" />}
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={{flexDirection: 'row', alignItems: 'center', marginBottom: 4}}>
                  <Text style={[styles.examTitle, {flex: 1}]} numberOfLines={2}>{exam.title}</Text>
                  <TouchableOpacity onPress={() => setEditingTitle(true)} style={{marginLeft: 8}}>
                    <MaterialCommunityIcons name="pencil" size={20} color="#fff" />
                  </TouchableOpacity>
                </View>
              )}

              {editingSubject ? (
                <View style={{flexDirection: 'row', alignItems: 'center', marginBottom: 8}}>
                  <TextInput
                    style={[{flex: 1, backgroundColor: 'rgba(255,255,255,0.2)', padding: 4, borderRadius: 4, color: '#fff'}]}
                    value={newSubject}
                    onChangeText={setNewSubject}
                    placeholder="Subject e.g. polity"
                    placeholderTextColor="rgba(255,255,255,0.5)"
                    autoCapitalize="none"
                    autoFocus
                  />
                  <TouchableOpacity onPress={() => handleUpdateField('subject', newSubject.toLowerCase())} style={{marginLeft: 8}} disabled={savingField}>
                    {savingField ? <ActivityIndicator size="small" color="#fff" /> : <MaterialCommunityIcons name="check" size={20} color="#fff" />}
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={{flexDirection: 'row', alignItems: 'center', marginBottom: 8}}>
                  <Text style={{color: 'rgba(255,255,255,0.9)', fontWeight: '600'}}>{exam.subject ? exam.subject.charAt(0).toUpperCase() + exam.subject.slice(1) : 'No Subject'}</Text>
                  <TouchableOpacity onPress={() => setEditingSubject(true)} style={{marginLeft: 8}}>
                    <MaterialCommunityIcons name="pencil" size={16} color="rgba(255,255,255,0.7)" />
                  </TouchableOpacity>
                </View>
              )}
              
              <Text style={styles.examMeta}>
                {[
                  exam.examType && exam.examType.toLowerCase() !== 'unknown' ? exam.examType : null,
                  exam.year
                ].filter(Boolean).join(' • ')}
              </Text>
            </View>

            <TouchableOpacity 
              style={[styles.statusToggleBtn, exam.status === 'published' ? {backgroundColor: colors.success} : {}]} 
              onPress={handleToggleStatus}
              disabled={savingField}
            >
              <MaterialCommunityIcons name={exam.status === 'published' ? "earth" : "eye-off"} size={16} color="#fff" />
              <Text style={{color: '#fff', fontSize: 12, fontWeight: '700', marginLeft: 4}}>
                {exam.status === 'published' ? 'Published' : 'Draft'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.examStatsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{exam.totalQuestions}</Text>
              <Text style={styles.statLabel}>Questions</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{exam.totalMarks}</Text>
              <Text style={styles.statLabel}>Marks</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{exam.durationMinutes}m</Text>
              <Text style={styles.statLabel}>Duration</Text>
            </View>
          </View>
          
          <TouchableOpacity 
              style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff', padding: 12, borderRadius: borderRadii.m, marginTop: 12}}
              onPress={() => router.push(`/exam/${id}/submissions`)}
          >
              <MaterialCommunityIcons name="format-list-checks" size={20} color={colors.primaryDark} />
              <Text style={{color: colors.primaryDark, fontWeight: '700', marginLeft: 8}}>View Submissions & Evaluate</Text>
          </TouchableOpacity>
        </View>

        {hasSections ? (
          sections.map((sec: any, sIdx: number) => (
            <View key={sec._id || sIdx} style={styles.sectionContainer}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{sec.title}</Text>
                <Text style={styles.sectionMeta}>{sec.questions?.length || 0} Questions</Text>
              </View>
              {sec.questions && sec.questions.map((q: any, qIdx: number) => renderQuestion(q, qIdx))}
            </View>
          ))
        ) : (
          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>All Questions</Text>
            {flatQuestions.map((q: any, qIdx: number) => renderQuestion(q, qIdx))}
          </View>
        )}
        
        <View style={{height: 40}} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 20, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { marginRight: 16 },
  headerTitle: { ...typography.h3, fontWeight: '800', color: colors.textPrimary, flex: 1 },
  content: { flex: 1, padding: 20 },
  examInfoCard: { backgroundColor: colors.primaryDark, padding: 20, borderRadius: borderRadii.l, marginBottom: 24 },
  examTitle: { ...typography.h4, color: '#fff', fontWeight: '700', marginBottom: 4 },
  examMeta: { color: 'rgba(255,255,255,0.8)', marginBottom: 16 },
  statusToggleBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  examStatsRow: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: 'rgba(0,0,0,0.2)', padding: 12, borderRadius: borderRadii.m },
  statBox: { alignItems: 'center', flex: 1 },
  statValue: { ...typography.body, color: '#fff', fontWeight: '700' },
  statLabel: { ...typography.caption, color: 'rgba(255,255,255,0.7)', fontSize: 10 },
  sectionContainer: { marginBottom: 24 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { ...typography.body, fontWeight: '700', color: colors.primaryDark, flex: 1 },
  sectionMeta: { ...typography.caption, color: colors.textSecondary },
  qCard: { backgroundColor: '#fff', padding: 16, borderRadius: borderRadii.m, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  qHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  qNum: { ...typography.caption, fontWeight: '700', color: colors.primary, backgroundColor: '#e1f5fe', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12 },
  qStatusBadge: { backgroundColor: '#ffebee', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12 },
  qStatusText: { ...typography.caption, color: colors.error, fontSize: 10, fontWeight: '600' },
  qText: { ...typography.body, color: colors.textPrimary, marginBottom: 12, lineHeight: 20 },
  qMetaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  qMetaText: { ...typography.caption, color: colors.textSecondary, marginRight: 8 },
  editPrompt: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#f0f0f0' },
  editPromptText: { ...typography.caption, color: colors.primary, fontWeight: '600', marginLeft: 4 }
});
