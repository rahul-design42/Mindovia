// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii, shadows } from '../../../theme';
import { Card } from '../../../components/common/Card';
import { Button } from '../../../components/common/Button';
import QuestionRenderer from '../../../components/QuestionRenderer';
import api from '../../../services/api';

export default function SolutionsReviewScreen() {
  const { id, attemptId } = useLocalSearchParams();
  const router = useRouter();

  const [exam, setExam] = useState<any>(null);
  const [attempt, setAttempt] = useState<any>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        if (!attemptId || !id) return;
        const [examRes, attemptRes] = await Promise.all([
          api.get(`/upsc/exams/${id}`),
          api.get(`/upsc/attempts/${attemptId}/analytics`)
        ]);
        
        const examData = examRes.data.data;
        setExam(examData);
        setAttempt(attemptRes.data.data);

        let flatQuestions: any[] = [];
        if (examData.sections && examData.sections.length > 0) {
          examData.sections.forEach((sec: any) => {
            flatQuestions = [...flatQuestions, ...(sec.questions || [])];
          });
        } else if (examData.questions) {
          flatQuestions = examData.questions;
        }
        setQuestions(flatQuestions);
      } catch (err) {
        console.error('Error fetching review data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id, attemptId]);

  if (loading || !exam || !attempt || questions.length === 0) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const currentQ = questions[currentIndex];
  const qId = currentQ._id || currentQ.questionId;
  const userAnsObj = attempt.responses.find((a: any) => String(a.questionId) === String(qId));
  const userSelected = userAnsObj ? userAnsObj.selectedOption : null;
  const correctAns = currentQ.correctAnswer;
  
  const isCorrect = userSelected === correctAns;
  const isSkipped = !userSelected;
  
  let statusText = 'Skipped';
  let statusColor = '#a0a0a0';
  let marksStr = '0 marks';
  
  if (!isSkipped) {
    if (isCorrect) {
      statusText = 'Correct';
      statusColor = colors.success;
      marksStr = `+${currentQ.marks || 2} marks`;
    } else {
      statusText = 'Incorrect';
      statusColor = colors.error;
      marksStr = `-${currentQ.negativeMarks || 0} marks`;
    }
  }

  const currentOptions = currentQ.options ? Object.keys(currentQ.options).map(k => ({ id: k, text: currentQ.options[k] })) : [];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={colors.primaryDark} />
          </TouchableOpacity>
          <View style={styles.headerTextContainer}>
            <Text style={styles.headerTitle}>Solutions Review</Text>
            <Text style={styles.headerSubtitle}>{exam.title}</Text>
          </View>
        </View>

        <View style={styles.progressRow}>
          <Text style={styles.progressTextLeft}>Question {currentIndex + 1} of {questions.length}</Text>
          <Text style={styles.progressTextRight}>{Math.round(((currentIndex + 1)/questions.length)*100)}% reviewed</Text>
        </View>
        <View style={styles.progressBarBg}>
          <View style={[styles.progressBarFill, {width:`${((currentIndex + 1)/questions.length)*100}%`}]} />
        </View>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={{padding: 20}}>
        <View style={styles.qMetaRow}>
          <View style={styles.subjectBadge}>
            <Text style={styles.subjectText}>
              {currentQ.subject ? currentQ.subject.charAt(0).toUpperCase() + currentQ.subject.slice(1) : exam.subject ? exam.subject.charAt(0).toUpperCase() + exam.subject.slice(1) : 'Test'}
            </Text>
          </View>
          <View style={[styles.statusBadge, {backgroundColor: `${statusColor}15`}]}><Text style={[styles.statusText, {color: statusColor}]}>{statusText}</Text></View>
          <View style={{flex:1}}/>
          <MaterialCommunityIcons name={isCorrect ? "plus-circle-outline" : (isSkipped ? "minus-circle-outline" : "close-circle-outline")} size={16} color={statusColor} />
          <Text style={[styles.marksText, {color: statusColor}]}>{marksStr}</Text>
        </View>

        <Card style={styles.qCard}>
          <View style={{flexDirection:'row'}}>
            <View style={styles.qNumBadge}><Text style={styles.qNumBadgeText}>{currentIndex + 1}</Text></View>
            <View style={{flex:1}}><QuestionRenderer content={currentQ.questionText} /></View>
          </View>
        </Card>

        {currentOptions.map((opt) => {
          let cardStyle = styles.optCard;
          let letterBoxStyle = styles.optLetterBox;
          let letterTextStyle = styles.optLetterText;
          let icon = null;

          const isOptCorrect = correctAns ? correctAns.split(',').includes(opt.id) : false;
          const isOptSelected = userSelected ? userSelected.split(',').includes(opt.id) : false;

          if (isOptCorrect) {
            cardStyle = [styles.optCard, {borderColor: colors.success, backgroundColor: '#e8f5e9'}];
            letterBoxStyle = [styles.optLetterBox, {backgroundColor: colors.success}];
            letterTextStyle = [styles.optLetterText, {color: '#fff'}];
            icon = <MaterialCommunityIcons name="check-circle-outline" size={24} color={colors.success} />;
          } else if (isOptSelected && !isOptCorrect) {
            cardStyle = [styles.optCard, {borderColor: colors.error, backgroundColor: '#ffebee'}];
            letterBoxStyle = [styles.optLetterBox, {backgroundColor: colors.error}];
            letterTextStyle = [styles.optLetterText, {color: '#fff'}];
            icon = <MaterialCommunityIcons name="close-circle-outline" size={24} color={colors.error} />;
          }

          return (
            <Card key={opt.id} style={cardStyle}>
              <View style={letterBoxStyle}><Text style={letterTextStyle}>{opt.id}</Text></View>
              <View style={{flex: 1, marginRight: 8}}><QuestionRenderer content={opt.text} /></View>
              {icon}
            </Card>
          );
        })}

        <View style={styles.answerSummaryRow}>
          <View style={styles.answerSummaryItem}>
            <View style={[styles.summaryDot, {backgroundColor: isSkipped ? '#a0a0a0' : (isCorrect ? colors.success : colors.error)}]} />
            <Text style={styles.summaryLabel}>Your Answer: <Text style={{color: isSkipped ? '#a0a0a0' : (isCorrect ? colors.success : colors.error), fontWeight:'700'}}>{userSelected ? `Option ${userSelected}` : 'Skipped'}</Text></Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.answerSummaryItem}>
            <View style={[styles.summaryDot, {backgroundColor:colors.success}]} />
            <Text style={styles.summaryLabel}>Correct: <Text style={{color:colors.success, fontWeight:'700'}}>Option {correctAns}</Text></Text>
          </View>
        </View>

        <Card style={styles.explanationCard}>
          <View style={styles.expHeader}>
            <MaterialCommunityIcons name="lightbulb-on-outline" size={20} color={colors.primaryDark} />
            <Text style={styles.expTitle}>Detailed Explanation</Text>
          </View>
          <View style={styles.expContent}>
            <View style={styles.expSection}>
              <View style={styles.expIconBox}><MaterialCommunityIcons name="book-open-outline" size={16} color={colors.primaryDark} /></View>
              <View style={{flex:1}}>
                <Text style={styles.expSectionTitle}>Explanation</Text>
                <QuestionRenderer content={currentQ.explanation || 'No detailed explanation provided for this question.'} />
              </View>
            </View>
          </View>
        </Card>

        <View style={{height:40}}/>
      </ScrollView>

      <View style={styles.footer}>
        <Button 
          title="Previous" 
          variant="outline" 
          onPress={() => setCurrentIndex(Math.max(0, currentIndex - 1))}
          disabled={currentIndex === 0}
          style={[{flex:1, marginRight:8}, currentIndex === 0 && {opacity: 0.5}]} 
          icon={<MaterialCommunityIcons name="arrow-left" size={20} color={colors.primary} />} 
        />
        <Button 
          title="Next Question" 
          onPress={() => setCurrentIndex(Math.min(questions.length - 1, currentIndex + 1))}
          disabled={currentIndex === questions.length - 1}
          style={[{flex:1, marginLeft:8}, currentIndex === questions.length - 1 && {opacity: 0.5}]} 
          icon={<MaterialCommunityIcons name="arrow-right" size={20} color="#fff" />} 
          iconRight 
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  header: { backgroundColor: '#fff', paddingTop: 50, paddingHorizontal: 20, paddingBottom: 16, ...shadows.small },
  headerTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  backBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.border, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  headerTextContainer: { flex: 1 },
  headerTitle: { ...typography.subtitle, color: colors.primaryDark, fontWeight: '700' },
  headerSubtitle: { ...typography.caption, color: colors.textSecondary },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  progressTextLeft: { ...typography.caption, color: colors.textSecondary },
  progressTextRight: { ...typography.caption, color: colors.primary, fontWeight: '600' },
  progressBarBg: { height: 4, backgroundColor: colors.border, borderRadius: 2 },
  progressBarFill: { height: 4, backgroundColor: colors.primary, borderRadius: 2 },
  
  content: { flex: 1 },
  qMetaRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  subjectBadge: { backgroundColor: '#e1f5fe', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, marginRight: 8 },
  subjectText: { ...typography.caption, color: colors.primary, fontWeight: '600' },
  statusBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  statusText: { ...typography.caption, fontWeight: '600' },
  marksText: { ...typography.caption, color: colors.error, fontWeight: '600', marginLeft: 4 },
  qCard: { padding: 20, marginBottom: 16 },
  qNumBadge: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primaryDark, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  qNumBadgeText: { ...typography.caption, color: '#fff', fontWeight: '700' },
  qText: { flex: 1, ...typography.body, color: colors.textPrimary, lineHeight: 24 },
  
  optCard: { flexDirection: 'row', alignItems: 'center', padding: 16, marginBottom: 12, borderRadius: borderRadii.l, borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff' },
  optLetterBox: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#f8f9fa', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  optLetterText: { ...typography.body, color: colors.textSecondary, fontWeight: '600' },
  optText: { flex: 1, ...typography.body, color: colors.textPrimary, lineHeight: 22, marginRight: 8 },
  
  answerSummaryRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f0f9ff', padding: 16, borderRadius: borderRadii.m, marginBottom: 24, borderWidth: 1, borderColor: '#e1f5fe' },
  answerSummaryItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  summaryDot: { width: 12, height: 12, borderRadius: 6, marginRight: 8 },
  summaryLabel: { ...typography.caption, color: colors.textSecondary },
  summaryDivider: { width: 1, height: 24, backgroundColor: colors.border },
  
  explanationCard: { padding: 0, overflow: 'hidden', marginBottom: 24 },
  expHeader: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#e1f5fe', padding: 16 },
  expTitle: { ...typography.body, color: colors.primaryDark, fontWeight: '700', marginLeft: 8 },
  expContent: { padding: 16 },
  expSection: { flexDirection: 'row', marginBottom: 20 },
  expIconBox: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#e1f5fe', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  expSectionTitle: { ...typography.caption, color: colors.primaryDark, fontWeight: '700', marginBottom: 4 },
  expSectionText: { ...typography.body, color: colors.textSecondary, lineHeight: 22 },
  
  footer: { flexDirection: 'row', backgroundColor: '#fff', padding: 20, borderTopWidth: 1, borderTopColor: colors.border, ...shadows.medium }
});
