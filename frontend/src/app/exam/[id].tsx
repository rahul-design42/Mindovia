import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors, typography, borderRadii, spacing } from '../../theme';
import api from '../../services/api';

export default function ExamPlaybackScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  
  const [loading, setLoading] = useState(true);
  const [exam, setExam] = useState<any>(null);
  
  useEffect(() => {
    const fetchExam = async () => {
      try {
        const res = await api.get(`/user-exams/${id}`);
        if (res.data?.success) {
          setExam(res.data.data);
        }
      } catch (e: any) {
        Alert.alert('Error', e.response?.data?.message || 'Failed to load exam');
        router.back();
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchExam();
  }, [id]);

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

  const handleNext = () => {
    if (currentQuestionIndex < (exam?.examData?.questions?.length || 0) - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    }
  };

  const handlePrev = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!exam || !exam.examData || !exam.examData.questions) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.errorText}>Invalid Exam Data</Text>
        <TouchableOpacity style={styles.exitBtn} onPress={() => router.back()}>
          <Text style={styles.exitBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const questions = exam.examData.questions;
  const currentQuestion = questions[currentQuestionIndex];



  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => {
          Alert.alert('Exit Exam?', 'Your progress will be lost.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Exit', style: 'destructive', onPress: () => router.back() }
          ]);
        }}>
          <MaterialCommunityIcons name="close" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>Preview: {exam.title}</Text>
      </View>

      {/* Progress Bar */}
      <View style={styles.progressBarBg}>
        <View style={[styles.progressBarFill, { width: `${((currentQuestionIndex + 1) / questions.length) * 100}%` }]} />
      </View>

      <ScrollView style={styles.contentArea} contentContainerStyle={{ padding: spacing.l }}>
        <Text style={styles.questionIndex}>Question {currentQuestionIndex + 1} of {questions.length}</Text>
        <Text style={styles.questionText}>{currentQuestion.questionText}</Text>
        
        <View style={styles.optionsContainer}>
          {currentQuestion.options.map((option: string, idx: number) => {
            return (
              <View 
                key={idx} 
                style={styles.optionBtn}
              >
                <View style={styles.radioOuter} />
                <Text style={styles.optionText}>{option}</Text>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Footer Navigation */}
      <View style={styles.footer}>
        <TouchableOpacity style={[styles.navBtn, currentQuestionIndex === 0 && styles.navBtnDisabled]} onPress={handlePrev} disabled={currentQuestionIndex === 0}>
          <MaterialCommunityIcons name="chevron-left" size={24} color={currentQuestionIndex === 0 ? '#9e9e9e' : colors.textPrimary} />
          <Text style={[styles.navBtnText, { color: currentQuestionIndex === 0 ? '#9e9e9e' : colors.textPrimary }]}>Prev</Text>
        </TouchableOpacity>
        
        {currentQuestionIndex === questions.length - 1 ? (
          <View style={{width: 60}} />
        ) : (
          <TouchableOpacity style={styles.navBtn} onPress={handleNext}>
            <Text style={styles.navBtnText}>Next</Text>
            <MaterialCommunityIcons name="chevron-right" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  center: { justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: spacing.m,
    paddingBottom: spacing.m,
    backgroundColor: '#ffffff',
  },
  backBtn: { padding: spacing.xs, marginRight: spacing.s },
  headerTitle: { flex: 1, ...typography.subtitle, fontWeight: '700', color: colors.textPrimary },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f4f8',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  timerText: { marginLeft: 4, fontWeight: '700', fontSize: 14 },
  progressBarBg: { height: 4, backgroundColor: '#e0e0e0', width: '100%' },
  progressBarFill: { height: '100%', backgroundColor: colors.primary },
  contentArea: { flex: 1 },
  questionIndex: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.m, fontWeight: '700' },
  questionText: { ...typography.h4, color: colors.textPrimary, marginBottom: spacing.xl, lineHeight: 28 },
  optionsContainer: { marginBottom: spacing.xl },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadii.m,
    padding: spacing.l,
    marginBottom: spacing.m,
  },
  optionBtnSelected: {
    borderColor: colors.primary,
    backgroundColor: '#e3f2fd',
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#9e9e9e',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.m,
  },
  radioOuterSelected: { borderColor: colors.primary },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  optionText: { flex: 1, ...typography.body, color: colors.textPrimary },
  optionTextSelected: { fontWeight: '700', color: colors.primaryDark },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.m,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingBottom: 40,
  },
  navBtn: { flexDirection: 'row', alignItems: 'center', padding: spacing.m },
  navBtnDisabled: { opacity: 0.5 },
  navBtnText: { ...typography.body, fontWeight: '700' },
  submitBtn: { backgroundColor: colors.primary, paddingHorizontal: spacing.xl, paddingVertical: spacing.m, borderRadius: borderRadii.m },
  submitBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 16 },
  errorText: { ...typography.subtitle, color: colors.textSecondary, marginBottom: spacing.m },
  exitBtn: { padding: spacing.m, backgroundColor: colors.primary, borderRadius: borderRadii.m },
  exitBtnText: { color: '#ffffff', fontWeight: '700' },
  resultContainer: { padding: spacing.xl, alignItems: 'center' },
  resultTitle: { ...typography.h3, fontWeight: '800', color: colors.primaryDark, marginBottom: spacing.xl },
  statsCard: { width: '100%', backgroundColor: '#ffffff', borderRadius: borderRadii.l, padding: spacing.l, marginBottom: spacing.xl, elevation: 2 },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  statLabel: { ...typography.body, color: colors.textSecondary },
  statValue: { ...typography.subtitle, fontWeight: '700' },
  finishBtn: { backgroundColor: colors.primary, width: '100%', padding: 16, borderRadius: borderRadii.m, alignItems: 'center' },
  finishBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 16 }
});
