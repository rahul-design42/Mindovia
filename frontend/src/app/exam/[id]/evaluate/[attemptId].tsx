import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, TextInput, Image } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii, shadows } from '../../../../theme';
import { Card } from '../../../../components/common/Card';
import { Button } from '../../../../components/common/Button';
import QuestionRenderer from '../../../../components/QuestionRenderer';
import api from '../../../../services/api';

export default function EvaluateAttemptScreen() {
  const { id, attemptId } = useLocalSearchParams();
  const router = useRouter();

  const [exam, setExam] = useState<any>(null);
  const [attempt, setAttempt] = useState<any>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [responses, setResponses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Evaluation states
  const [evaluationData, setEvaluationData] = useState<Record<string, { marks: string, remarks: string }>>({});
  const [submitting, setSubmitting] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [examRes, analyticsRes] = await Promise.all([
          api.get(`/upsc/exams/${id}`),
          api.get(`/upsc/attempts/${attemptId}/analytics`)
        ]);

        const examData = examRes.data.data;
        const analyticsData = analyticsRes.data.data;

        let flatQuestions: any[] = [];
        if (examData.sections && examData.sections.length > 0) {
          examData.sections.forEach((sec: any) => {
            if (sec.subsections && sec.subsections.length > 0) {
              sec.subsections.forEach((sub: any) => {
                flatQuestions = [...flatQuestions, ...(sub.questions || [])];
              });
            }
            flatQuestions = [...flatQuestions, ...(sec.questions || [])];
          });
        } else if (examData.questions) {
          flatQuestions = examData.questions;
        }

        setExam(examData);
        setAttempt(analyticsData.attempt);
        setQuestions(flatQuestions);
        setResponses(analyticsData.responses);

        // Pre-fill evaluation data
        const initialEvalData: Record<string, { marks: string, remarks: string }> = {};
        analyticsData.responses.forEach((res: any) => {
          if (res.isEvaluated) {
            initialEvalData[res.questionId] = {
              marks: res.marksObtained !== undefined ? res.marksObtained.toString() : '',
              remarks: res.teacherRemarks || ''
            };
          }
        });
        setEvaluationData(initialEvalData);

      } catch (err) {
        console.error('Error fetching evaluation data:', err);
      } finally {
        setLoading(false);
      }
    };
    if (id && attemptId) fetchData();
  }, [id, attemptId]);

  const handleEvaluate = async (questionId: string, qType: string) => {
    try {
      setSubmitting(prev => ({ ...prev, [questionId]: true }));
      const data = evaluationData[questionId] || { marks: '0', remarks: '' };
      
      await api.put(`/upsc/attempts/${attemptId}/evaluate/${questionId}`, {
        marks: parseFloat(data.marks || '0'),
        teacherRemarks: data.remarks
      });

      // Update local state to reflect evaluated
      setResponses(prev => prev.map(r => 
        r.questionId === questionId 
          ? { ...r, isEvaluated: true, marksObtained: parseFloat(data.marks || '0'), teacherRemarks: data.remarks }
          : r
      ));

    } catch (err) {
      console.error('Failed to evaluate', err);
    } finally {
      setSubmitting(prev => ({ ...prev, [questionId]: false }));
    }
  };

  const handleEvaluationChange = (questionId: string, field: 'marks' | 'remarks', value: string) => {
    setEvaluationData(prev => ({
      ...prev,
      [questionId]: {
        ...(prev[questionId] || { marks: '', remarks: '' }),
        [field]: value
      }
    }));
  };

  if (loading || !exam || !attempt) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const getResponse = (qId: string) => responses.find(r => r.questionId === qId);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>Evaluate Submission</Text>
          <Text style={styles.headerSubtitle}>{exam.title}</Text>
        </View>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20 }}>
        {questions.map((q, idx) => {
          const qId = q._id || q.questionId;
          const response = getResponse(qId);
          const isDescriptive = q.questionType === 'DESCRIPTIVE';
          const needsEvaluation = isDescriptive && response && (response.descriptiveAnswer || response.attachments?.length > 0);
          
          return (
            <Card key={idx} style={styles.questionCard}>
              <View style={styles.qHeader}>
                <View style={styles.qNumBadge}>
                  <Text style={styles.qNumBadgeText}>{idx + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.qTypeLabel}>
                    {q.questionType} • Max Marks: {q.marks || 0}
                  </Text>
                </View>
                {needsEvaluation && (
                  <View style={[styles.statusBadge, { backgroundColor: response.isEvaluated ? 'rgba(76, 175, 80, 0.1)' : 'rgba(252, 163, 17, 0.1)' }]}>
                    <Text style={[styles.statusBadgeText, { color: response.isEvaluated ? colors.success : '#fca311' }]}>
                      {response.isEvaluated ? 'Evaluated' : 'Needs Grading'}
                    </Text>
                  </View>
                )}
              </View>

              <QuestionRenderer content={q.questionText} />

              {!isDescriptive && (
                <View style={styles.objectiveSection}>
                  <Text style={styles.sectionLabel}>Correct Answer: {q.correctAnswer}</Text>
                  {response?.selectedOption ? (
                    <Text style={[styles.sectionLabel, { color: response.selectedOption === q.correctAnswer ? colors.success : colors.error }]}>
                      Student Answer: {response.selectedOption}
                    </Text>
                  ) : (
                    <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Not Answered</Text>
                  )}
                </View>
              )}

              {isDescriptive && response && (
                <View style={styles.descriptiveSection}>
                  <Text style={styles.sectionLabel}>Student's Answer:</Text>
                  <View style={styles.answerBox}>
                    {response.descriptiveAnswer ? (
                      <Text style={styles.answerText}>{response.descriptiveAnswer}</Text>
                    ) : (
                      <Text style={[styles.answerText, { color: colors.textSecondary, fontStyle: 'italic' }]}>No text provided.</Text>
                    )}
                  </View>

                  {response.attachments && response.attachments.length > 0 && (
                    <View style={styles.attachmentsSection}>
                      <Text style={styles.sectionLabel}>Attachments:</Text>
                      {response.attachments.map((att: any, attIdx: number) => (
                        <View key={attIdx} style={styles.attachmentChip}>
                           <MaterialCommunityIcons name="paperclip" size={16} color={colors.primary} />
                           <Text style={styles.attachmentText} numberOfLines={1}>{att.fileName || 'Attachment'}</Text>
                           <Button title="View" variant="outline" onPress={() => {}} style={{marginLeft: 8}} />
                        </View>
                      ))}
                    </View>
                  )}

                  <View style={styles.evaluationBox}>
                    <Text style={styles.sectionLabel}>Grade this Answer</Text>
                    <View style={styles.gradeRow}>
                      <TextInput
                        style={styles.marksInput}
                        placeholder="Marks"
                        keyboardType="numeric"
                        value={evaluationData[qId]?.marks || ''}
                        onChangeText={(val) => handleEvaluationChange(qId, 'marks', val)}
                      />
                      <Text style={styles.marksMaxText}>/ {q.marks || 0}</Text>
                    </View>
                    <TextInput
                      style={styles.remarksInput}
                      placeholder="Teacher Remarks (optional)"
                      multiline
                      numberOfLines={3}
                      value={evaluationData[qId]?.remarks || ''}
                      onChangeText={(val) => handleEvaluationChange(qId, 'remarks', val)}
                    />
                    <Button 
                      title={response.isEvaluated ? "Update Grade" : "Submit Grade"} 
                      onPress={() => handleEvaluate(qId, q.questionType)} 
                      loading={submitting[qId]} 
                    />
                  </View>
                </View>
              )}
            </Card>
          );
        })}
        <View style={{height: 40}} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { 
      flexDirection: 'row', alignItems: 'center', padding: 20, paddingTop: 50, 
      backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border 
  },
  backBtn: { marginRight: 16 },
  headerTitle: { ...typography.h3, color: colors.textPrimary },
  headerSubtitle: { ...typography.caption, color: colors.textSecondary },
  
  questionCard: { padding: 20, marginBottom: 16 },
  qHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  qNumBadge: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  qNumBadgeText: { ...typography.body, color: '#fff', fontWeight: '700' },
  qTypeLabel: { ...typography.caption, color: colors.textSecondary, textTransform: 'uppercase', fontWeight: '600' },
  
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  statusBadgeText: { ...typography.caption, fontSize: 10, fontWeight: '700' },
  
  sectionLabel: { ...typography.body, fontWeight: '600', color: colors.textPrimary, marginBottom: 8 },
  
  objectiveSection: { marginTop: 16, padding: 12, backgroundColor: '#f8f9fa', borderRadius: borderRadii.s, borderWidth: 1, borderColor: colors.border },
  
  descriptiveSection: { marginTop: 16 },
  answerBox: { padding: 16, backgroundColor: '#f8f9fa', borderRadius: borderRadii.s, borderWidth: 1, borderColor: colors.border, marginBottom: 16 },
  answerText: { ...typography.body, color: colors.textPrimary, lineHeight: 24 },
  
  attachmentsSection: { marginBottom: 16 },
  attachmentChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 12, borderRadius: borderRadii.s, borderWidth: 1, borderColor: colors.border, marginBottom: 8 },
  attachmentText: { ...typography.body, flex: 1, marginLeft: 8 },
  
  evaluationBox: { padding: 16, backgroundColor: '#f0f9ff', borderRadius: borderRadii.m, borderWidth: 1, borderColor: 'rgba(0, 119, 230, 0.2)' },
  gradeRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  marksInput: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: borderRadii.s, paddingHorizontal: 12, paddingVertical: 8, width: 80, textAlign: 'center', ...typography.body },
  marksMaxText: { ...typography.body, color: colors.textSecondary, marginLeft: 12, fontWeight: '600' },
  remarksInput: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: borderRadii.s, padding: 12, ...typography.body, minHeight: 80, textAlignVertical: 'top', marginBottom: 16 }
});
