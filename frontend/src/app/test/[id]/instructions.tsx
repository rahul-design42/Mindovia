import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Dimensions, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, typography, borderRadii, shadows } from '../../../theme';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import api from '../../../services/api';

const { width } = Dimensions.get('window');

const PURPLE_PRIMARY = '#7c3aed';
const PURPLE_DARK = '#2e1065';

export default function TestInstructionsScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [exam, setExam] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [timeRemainingStr, setTimeRemainingStr] = useState<string>('');
  const [isScheduledInFuture, setIsScheduledInFuture] = useState(false);

  useEffect(() => {
    const fetchExam = async () => {
      try {
        const res = await api.get(`/upsc/exams/${id}`);
        setExam(res.data.data);
      } catch (err) {
        console.error('Error fetching exam:', err);
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchExam();
  }, [id]);

  const getExamStartTime = (examData: any) => {
    if (examData?.publishSettings?.startAt) return new Date(examData.publishSettings.startAt);
    if (examData?.scheduledAt) return new Date(examData.scheduledAt);
    return null;
  };

  useEffect(() => {
    if (!exam) return;
    const startTime = getExamStartTime(exam);
    if (!startTime) return;

    const updateTimer = () => {
      const diff = startTime.getTime() - Date.now();
      if (diff <= 0) {
        setIsScheduledInFuture(false);
        setTimeRemainingStr('');
      } else {
        setIsScheduledInFuture(true);
        const d = Math.floor(diff / (1000 * 60 * 60 * 24));
        const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
        const m = Math.floor((diff / 1000 / 60) % 60);
        const s = Math.floor((diff / 1000) % 60);

        let str = '';
        if (d > 0) str += `${d} days `;
        if (h > 0 || d > 0) str += `${h} hours `;
        str += `${m} minutes ${s} seconds`;
        setTimeRemainingStr(str.trim());
      }
    };

    updateTimer();
    const intervalId = setInterval(updateTimer, 1000);
    return () => clearInterval(intervalId);
  }, [exam]);

  const handleStartExam = async () => {
    try {
      // Create a test attempt in the backend
      const res = await api.post(`/upsc/attempts/start`, { examId: id });
      router.replace(`/test/${id}/attempt?attemptId=${res.data.data._id || res.data.data.id || ''}`);
    } catch (err) {
      console.error('Failed to start attempt', err);
      // Fallback if backend start attempt fails for now
      router.replace(`/test/${id}/attempt`);
    }
  };

  if (loading || !exam) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const checkNegativeMarking = () => {
    if (!exam) return false;
    if (exam.questions?.some((q: any) => (q.negativeMarks || 0) > 0)) return true;
    if (exam.sections?.some((sec: any) => {
      if ((sec.negativeMarks || 0) > 0) return true;
      if (sec.questions?.some((q: any) => (q.negativeMarks || 0) > 0)) return true;
      if (sec.subsections?.some((sub: any) => sub.questions?.some((q: any) => (q.negativeMarks || 0) > 0))) return true;
      return false;
    })) return true;
    return false;
  };

  const hasNegative = checkNegativeMarking();

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollContent} contentContainerStyle={styles.scrollPadding} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <MaterialCommunityIcons name="arrow-left" size={20} color={PURPLE_DARK} />
          </TouchableOpacity>
          <View style={styles.headerTextContainer}>
            <Text style={styles.headerTitle}>{exam.title || 'Mock'}</Text>
            <Text style={styles.headerSubtitle}>
              {exam.subject ? exam.subject.charAt(0).toUpperCase() + exam.subject.slice(1) : 'Competitive Examination'}
            </Text>
          </View>
          <View style={styles.difficultyBadge}>
            <Text style={styles.difficultyText}>{exam.difficulty ? exam.difficulty.charAt(0).toUpperCase() + exam.difficulty.slice(1) : 'Standard'}</Text>
          </View>
        </View>

        <View style={styles.overviewCard}>
          <Text style={styles.overviewTitle}>TEST OVERVIEW</Text>
          
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <View style={styles.statIconContainer}>
                <MaterialCommunityIcons name="help-circle-outline" size={20} color="#fff" />
              </View>
              <View style={{flex: 1}}>
                <Text style={styles.statValue}>{exam.totalQuestions || 0}</Text>
                <Text style={styles.statLabel}>Questions</Text>
              </View>
            </View>
            
            <View style={styles.statBox}>
              <View style={styles.statIconContainer}>
                <MaterialCommunityIcons name="star-outline" size={20} color="#fff" />
              </View>
              <View style={{flex: 1}}>
                <Text style={styles.statValue}>{exam.totalMarks || 0}</Text>
                <Text style={styles.statLabel}>Total Marks</Text>
              </View>
            </View>
            
            <View style={styles.statBox}>
              <View style={styles.statIconContainer}>
                <MaterialCommunityIcons name="clock-outline" size={20} color="#fff" />
              </View>
              <View style={{flex: 1}}>
                <Text style={styles.statValue}>{exam.durationMinutes || 0} min</Text>
                <Text style={styles.statLabel}>Duration</Text>
              </View>
            </View>
            
            <View style={styles.statBox}>
              <View style={styles.statIconContainer}>
                <MaterialCommunityIcons name="minus-circle-outline" size={20} color="#fff" />
              </View>
              <View style={{flex: 1}}>
                <Text style={[styles.statValue, {fontSize: 14}]} numberOfLines={1} adjustsFontSizeToFit>{hasNegative ? 'Present' : 'None'}</Text>
                <Text style={styles.statLabel} numberOfLines={2}>Negative Marks</Text>
              </View>
            </View>
          </View>

          {exam.sections && exam.sections.length > 0 && (
            <View style={styles.sectionsRow}>
              <MaterialCommunityIcons name="layers-outline" size={18} color={colors.textSecondary} style={{ marginRight: 8 }} />
              <Text style={styles.sectionsLabel}>Sections:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {exam.sections
                  .filter((sec: any) => !sec.parentSectionId && !sec.isSubsection && !sec.subsectionId)
                  .map((sec: any) => (
                  <View key={sec._id || sec.title} style={styles.sectionBadge}>
                    <Text style={styles.sectionText}>{sec.title}</Text>
                  </View>
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        <View style={styles.legendCard}>
          <Text style={styles.legendTitle}>Question Status Legend</Text>
          <View style={styles.legendGrid}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#e2e8f0' }]} />
              <Text style={styles.legendText}>Not Visited</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#ef4444' }]} />
              <Text style={styles.legendText}>Not Answered</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#10b981' }]} />
              <Text style={styles.legendText}>Answered</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#f59e0b' }]} />
              <Text style={styles.legendText}>Marked for Review</Text>
            </View>
          </View>
        </View>

        {exam.instructions && exam.instructions.length > 0 && (
          <View style={styles.rulesCard}>
            <View style={styles.rulesHeader}>
              <MaterialCommunityIcons name="shield-check-outline" size={20} color={PURPLE_PRIMARY} style={{marginRight: 8}} />
              <Text style={styles.rulesTitle}>Rules & Regulations</Text>
            </View>
            {exam.instructions.map((rule: string, index: number) => (
              <View key={index} style={styles.ruleRow}>
                <MaterialCommunityIcons name="check-circle-outline" size={20} color={PURPLE_PRIMARY} style={{marginRight: 12, marginTop: 2}} />
                <Text style={styles.ruleText}>{rule}</Text>
              </View>
            ))}
          </View>
        )}
        
        <View style={{ height: 100 }} />
      </ScrollView>

      <View style={styles.footer}>
        {isScheduledInFuture ? (
          <View style={[styles.startBtn, { backgroundColor: '#94a3b8' }]}>
            <Text style={styles.startBtnText}>Exam Not Started Yet</Text>
            <Text style={{color: '#fff', fontSize: 12, marginTop: 4, fontWeight: '600'}}>Starting in {timeRemainingStr}</Text>
          </View>
        ) : (
          <TouchableOpacity style={styles.startBtn} onPress={handleStartExam}>
            <Text style={styles.startBtnText}>Start Exam</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fc' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 60,
    paddingBottom: 20,
    backgroundColor: '#f8f9fc',
  },
  backBtn: {
    width: 40, height: 40,
    borderRadius: 20,
    borderWidth: 1, borderColor: colors.border,
    justifyContent: 'center', alignItems: 'center',
    marginRight: 16,
    backgroundColor: '#fff'
  },
  headerTextContainer: { flex: 1 },
  headerTitle: { ...typography.h4, color: PURPLE_DARK, fontWeight: '800' },
  headerSubtitle: { ...typography.caption, color: colors.textSecondary },
  difficultyBadge: {
    backgroundColor: '#f59e0b',
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 16,
  },
  difficultyText: { ...typography.caption, color: '#fff', fontWeight: '700' },
  scrollContent: { flex: 1 },
  scrollPadding: { paddingHorizontal: 20, paddingBottom: 20 },
  overviewCard: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
    ...shadows.small,
    shadowOpacity: 0.05,
    elevation: 2,
  },
  overviewTitle: { 
    ...typography.caption, 
    color: colors.textSecondary, 
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 16
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statBox: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f3ff',
    padding: 12,
    borderRadius: 16,
    marginBottom: 12,
  },
  statIconContainer: {
    backgroundColor: PURPLE_PRIMARY,
    padding: 8,
    borderRadius: 20,
    marginRight: 12,
  },
  statValue: { ...typography.body, color: PURPLE_DARK, fontWeight: '800' },
  statLabel: { ...typography.caption, color: colors.textSecondary, fontSize: 11 },
  sectionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 16,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  sectionsLabel: { ...typography.caption, color: colors.textSecondary, marginRight: 12 },
  sectionBadge: {
    backgroundColor: '#ede9fe',
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 16, marginRight: 8,
  },
  sectionText: { ...typography.caption, color: PURPLE_PRIMARY, fontWeight: '600' },
  legendCard: { 
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 20, 
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
    ...shadows.small,
    shadowOpacity: 0.05,
    elevation: 2,
  },
  legendTitle: { ...typography.body, color: PURPLE_DARK, fontWeight: '800', marginBottom: 16 },
  legendGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  legendItem: { width: '50%', flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  legendDot: { width: 12, height: 12, borderRadius: 6, marginRight: 12 },
  legendText: { ...typography.caption, color: colors.textPrimary },
  rulesCard: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 24,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
    ...shadows.small,
    shadowOpacity: 0.05,
    elevation: 2,
  },
  rulesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16
  },
  rulesTitle: { ...typography.body, color: PURPLE_DARK, fontWeight: '800' },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  ruleText: { flex: 1, ...typography.body, color: colors.textPrimary, lineHeight: 22 },
  footer: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: 'transparent', 
    padding: 20, 
    paddingBottom: 30,
  },
  startBtn: {
    backgroundColor: PURPLE_PRIMARY,
    paddingVertical: 18,
    borderRadius: 30,
    alignItems: 'center',
    ...shadows.medium,
    shadowColor: PURPLE_PRIMARY,
  },
  startBtnText: {
    color: '#fff',
    ...typography.body,
    fontWeight: '800',
    fontSize: 16
  }
});
