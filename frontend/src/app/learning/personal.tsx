// @ts-nocheck
import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator, FlatList, Modal } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { colors, typography, borderRadii, spacing } from '../../theme';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { CompactCard, StatChip, SmallButton } from '../../components/common/AnalyticsComponents';

export default function PersonalWorkspaceScreen() {
  const router = useRouter();
  const { tab } = useLocalSearchParams();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState(tab ? (Array.isArray(tab) ? tab[0] : tab) : 'Overview');

  useEffect(() => {
    if (tab) {
      setActiveTab(Array.isArray(tab) ? tab[0] : tab);
    }
  }, [tab]);
  const [stats, setStats] = useState<any>(null);
  const [myExams, setMyExams] = useState<any[]>([]);
  const [practiceData, setPracticeData] = useState<any>(null);
  const [revisionData, setRevisionData] = useState<any>(null);
  const [progressData, setProgressData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [examToDelete, setExamToDelete] = useState<{ id: string, isDraft: boolean } | null>(null);

  const tabs = [
    'Overview',
    'My Exams',
    'Practice',
    'Revision',
    'Progress'
  ];

  useEffect(() => {
    if (activeTab === 'Overview') fetchStats();
    if (activeTab === 'My Exams') fetchMyExams();
    if (activeTab === 'Practice') fetchPractice();
    if (activeTab === 'Revision') fetchRevision();
    if (activeTab === 'Progress') fetchProgress();
  }, [activeTab]);

  useFocusEffect(
    useCallback(() => {
      if (activeTab === 'My Exams') fetchMyExams();
      if (activeTab === 'Overview') fetchStats();
    }, [activeTab])
  );

  const fetchStats = async () => {
    try {
      const res = await api.get('/personal-learning/overview');
      if (res.data?.success) setStats(res.data.data);
    } catch (e) {
      console.error('Failed to fetch stats', e);
    }
  };

  const fetchPractice = async () => {
    try {
      setLoading(true);
      const res = await api.get('/personal-learning/practice');
      if (res.data?.success) setPracticeData(res.data.data);
    } catch (e: any) {
      console.error('Failed to fetch practice', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchRevision = async () => {
    try {
      setLoading(true);
      const res = await api.get('/personal-learning/revision');
      if (res.data?.success) setRevisionData(res.data.data);
    } catch (e: any) {
      console.error('Failed to fetch revision', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchProgress = async () => {
    try {
      setLoading(true);
      const res = await api.get('/personal-learning/progress');
      if (res.data?.success) setProgressData(res.data.data);
    } catch (e: any) {
      console.error('Failed to fetch progress', e);
    } finally {
      setLoading(false);
    }
  };

  const startSession = async (type: string, filters: any = {}) => {
    try {
      setLoading(true);
      const res = await api.post('/personal-learning/practice/session', { type, count: 10, filters });
      if (res.data?.success && res.data?.data?.sessionId) {
        const sessionId = res.data.data.sessionId;
        router.push(`/test/${sessionId}/attempt?attemptId=${sessionId}`);
      }
    } catch (e: any) {
      Alert.alert('Error', e.response?.data?.message || 'Failed to start session');
    } finally {
      setLoading(false);
    }
  };

  const fetchMyExams = async () => {
    try {
      setLoading(true);
      const res = await api.get('/upsc/exams?myExams=true');
      if (res.data?.success) setMyExams(res.data.data);
    } catch (e: any) {
      console.error('Failed to fetch my exams', e);
    } finally {
      setLoading(false);
    }
  };

  const uploadJSONExam = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'application/json' });
      if (result.canceled) return;
      
      const file = result.assets[0];
      // Note: React Native's fetch/FormData handles file uploads well, but we need JSON.
      // Since it's a JSON file, we can read it using fetch if it's a local URI, or just upload as multipart.
      // Wait, the backend expects JSON in req.body.
      const response = await fetch(file.uri);
      const jsonStr = await response.text();
      const examData = JSON.parse(jsonStr);

      const res = await api.post('/user-exams/upload', { examData });
      if (res.data?.success) {
        Alert.alert('Success', 'Exam uploaded successfully');
        fetchMyExams();
      }
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || err.message || 'Failed to upload exam');
    }
  };

  const deleteExam = (id: string, isDraft: boolean = false) => {
    setExamToDelete({ id, isDraft });
    setDeleteModalVisible(true);
  };

  const confirmDeleteExam = async () => {
    if (!examToDelete) return;
    try {
      setLoading(true);
      if (examToDelete.isDraft) {
         await api.delete(`/drafts/${examToDelete.id}`);
      } else {
         await api.delete(`/upsc/exams/${examToDelete.id}`);
      }
      setDeleteModalVisible(false);
      setExamToDelete(null);
      fetchMyExams();
    } catch (e: any) {
      Alert.alert('Unable to delete exam', e.response?.data?.message || 'No data has been removed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'Overview':
        return (
          <View style={styles.tabContent}>
            <View style={styles.greetingRow}>
              <View>
                <Text style={styles.greetingText}>{stats?.user?.greeting || 'Welcome back,'}</Text>
                <Text style={styles.userName}>{stats?.user?.name || user?.name || 'Aspirant'}</Text>
              </View>
              <View style={styles.streakBadge}>
                <MaterialCommunityIcons name="fire" size={20} color="#FF9800" />
                <Text style={styles.streakText}>{stats?.stats?.streak?.current || 0} Day Streak</Text>
              </View>
            </View>

            {/* Daily Goal */}
            <View style={styles.goalCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.m }}>
                <Text style={styles.goalTitle}>Today's Goal</Text>
                <Text style={styles.goalText}>{stats?.stats?.dailyProgress?.completedMinutes || 0} / {stats?.stats?.dailyProgress?.targetMinutes || 60} min</Text>
              </View>
              <View style={styles.progressBarBg}>
                <View style={[styles.progressBarFill, { width: `${stats?.stats?.dailyProgress?.percentage || 0}%` }]} />
              </View>
              <Text style={[styles.goalText, { marginTop: spacing.xs }]}>
                {stats?.stats?.dailyProgress?.remainingMinutes > 0 ? `${stats?.stats?.dailyProgress?.remainingMinutes} minutes left` : 'Goal completed!'}
              </Text>
            </View>

            {/* Recommendations */}
            {stats?.recommendations && stats.recommendations.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>For You</Text>
                {stats.recommendations.map((rec: any) => (
                  <TouchableOpacity key={rec.id} style={styles.goalCard} onPress={() => setActiveTab(rec.action.includes('revision') ? 'Revision' : 'Practice')}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                      <MaterialCommunityIcons name="lightbulb-on-outline" size={20} color={colors.primary} style={{ marginRight: 8 }} />
                      <Text style={[styles.goalTitle, { marginBottom: 0 }]}>{rec.title}</Text>
                    </View>
                    <Text style={styles.description}>{rec.message}</Text>
                  </TouchableOpacity>
                ))}
              </>
            )}

            {/* Quick Actions */}
            <Text style={styles.sectionTitle}>Quick Actions</Text>
            <View style={styles.actionGrid}>
              <TouchableOpacity style={styles.actionCard} onPress={() => setActiveTab('Practice')}>
                <View style={[styles.iconBox, { backgroundColor: '#e3f2fd' }]}>
                  <MaterialCommunityIcons name="clipboard-text-outline" size={24} color="#1976d2" />
                </View>
                <Text style={styles.actionTitle}>Continue Last Activity</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.actionCard} onPress={() => setActiveTab('Practice')}>
                <View style={[styles.iconBox, { backgroundColor: '#e8f5e9' }]}>
                  <MaterialCommunityIcons name="head-lightbulb-outline" size={24} color="#388e3c" />
                </View>
                <Text style={styles.actionTitle}>Practice Questions</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.actionCard} onPress={() => setActiveTab('My Exams')}>
                <View style={[styles.iconBox, { backgroundColor: '#fff3e0' }]}>
                  <MaterialCommunityIcons name="file-document-outline" size={24} color="#f57c00" />
                </View>
                <Text style={styles.actionTitle}>Open My Exams</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.actionCard} onPress={() => setActiveTab('Revision')}>
                <View style={[styles.iconBox, { backgroundColor: '#f3e5f5' }]}>
                  <MaterialCommunityIcons name="history" size={24} color="#7b1fa2" />
                </View>
                <Text style={styles.actionTitle}>Revision</Text>
              </TouchableOpacity>
            </View>

            {/* Stats Summary */}
            <Text style={styles.sectionTitle}>Performance Summary</Text>
            <View style={styles.statsGrid}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{stats?.stats?.questionsSolved || 0}</Text>
                <Text style={styles.statLabel}>Questions Solved</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{stats?.stats?.accuracy || 0}%</Text>
                <Text style={styles.statLabel}>Accuracy</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{stats?.stats?.studyHours || '0.0'}h</Text>
                <Text style={styles.statLabel}>Study Time</Text>
              </View>
            </View>
          </View>
        );
      case 'My Exams':
        return (
          <View style={styles.tabContent}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Text style={styles.sectionTitle}>My Exams</Text>
              <TouchableOpacity style={styles.uploadBtn} onPress={() => router.push('/editor/exam/create')}>
                <MaterialCommunityIcons name="plus" size={16} color="#fff" />
                <Text style={styles.uploadBtnText}>Create Exam</Text>
              </TouchableOpacity>
            </View>
            
            {loading ? <ActivityIndicator size="large" color={colors.primary} /> : (
              myExams.length === 0 ? (
                <View style={styles.emptyState}>
                  <MaterialCommunityIcons name="file-document-outline" size={48} color={colors.textTertiary} />
                  <Text style={styles.emptyTitle}>No Exams Uploaded</Text>
                  <Text style={styles.emptyText}>Upload your own JSON format exams to practice.</Text>
                </View>
              ) : (
                myExams.map(exam => (
                  <CompactCard key={exam._id} style={{ padding: 16 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12, gap: 12 }}>
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} ellipsizeMode="tail" style={{ fontSize: 18, fontWeight: '700', color: colors.textPrimary, marginBottom: 2 }}>{exam.title}</Text>
                        <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                          {exam.isDraft ? 'Incomplete Draft' : 'Personal Learning'} • {exam.totalQuestions || 0} Questions
                        </Text>
                      </View>
                      {exam.isDraft && (
                        <View style={[styles.examBadge, {backgroundColor: '#fff3e0', flexShrink: 0}]}>
                          <Text style={[styles.examBadgeText, {color: '#e65100'}]}>DRAFT</Text>
                        </View>
                      )}
                    </View>

                    {exam.userProgress && exam.userProgress.attempts > 0 && (
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#f0f0f0', borderBottomWidth: 1, borderBottomColor: '#f0f0f0', marginBottom: 12 }}>
                        <StatChip label="Latest" value={exam.userProgress.latestScore} maxValue={exam.totalMarks || 0} color={colors.primary} />
                        <StatChip label="Best" value={exam.userProgress.bestScore} maxValue={exam.totalMarks || 0} color={colors.success} />
                        <StatChip label="Attempts" value={exam.userProgress.attempts} color={colors.textPrimary} />
                      </View>
                    )}

                    <View style={{ flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'center' }}>
                      {exam.isDraft ? (
                        <SmallButton title="Edit Draft" icon="pencil-outline" onPress={() => router.push(`/editor/exam/${exam._id}` as any)} variant="outline" color={colors.primary} />
                      ) : (
                        exam.userProgress && exam.userProgress.attempts > 0 ? (
                          <>
                            <View style={{ marginRight: 8 }}><SmallButton title="Attempt Again" icon="refresh" onPress={() => router.push(`/test/${exam._id}/instructions`)} variant="outline" color={colors.primary} /></View>
                            <View style={{ marginRight: 8 }}><SmallButton title="Progress" icon="chart-line" onPress={() => router.push(`/test/${exam._id}/progress`)} variant="outline" color={colors.success} /></View>
                          </>
                        ) : (
                          <View style={{ marginRight: 8 }}><SmallButton title="Start Exam" icon="play-circle-outline" onPress={() => router.push(`/test/${exam._id}/instructions`)} variant="outline" color={colors.primary} /></View>
                        )
                      )}
                      <View style={{ marginLeft: 'auto' }}>
                        <SmallButton title="Delete" icon="delete-outline" onPress={() => deleteExam(exam._id, exam.isDraft)} variant="outline" color="#d32f2f" />
                      </View>
                    </View>
                  </CompactCard>
                ))
              )
            )}
          </View>
        );
      case 'Practice':
        return (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>Practice Hub</Text>
            {loading ? <ActivityIndicator size="large" color={colors.primary} /> : (
              <>
                {/* Modules Grid */}
                <View style={styles.actionGrid}>
                  <TouchableOpacity style={styles.actionCard} onPress={() => startSession('random')}>
                    <View style={[styles.iconBox, { backgroundColor: '#e3f2fd' }]}><MaterialCommunityIcons name="head-lightbulb-outline" size={24} color="#1976d2" /></View>
                    <Text style={styles.actionTitle}>Random Practice</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.actionCard} onPress={() => {}}>
                    <View style={[styles.iconBox, { backgroundColor: '#ffebee' }]}><MaterialCommunityIcons name="alert-circle-outline" size={24} color="#d32f2f" /></View>
                    <Text style={styles.actionTitle}>Weak Areas</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.actionCard} onPress={() => {}}>
                    <View style={[styles.iconBox, { backgroundColor: '#e8f5e9' }]}><MaterialCommunityIcons name="clipboard-text-outline" size={24} color="#388e3c" /></View>
                    <Text style={styles.actionTitle}>Mock Tests</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.actionCard} onPress={() => {}}>
                    <View style={[styles.iconBox, { backgroundColor: '#f3e5f5' }]}><MaterialCommunityIcons name="history" size={24} color="#7b1fa2" /></View>
                    <Text style={styles.actionTitle}>Previous Papers</Text>
                  </TouchableOpacity>
                </View>

                {/* Subjects */}
                {practiceData?.subjects?.length > 0 && (
                  <View style={{ marginTop: spacing.l }}>
                    <Text style={[styles.sectionTitle, { fontSize: 16 }]}>Practice by Subject</Text>
                    {practiceData.subjects.map((sub: string, i: number) => (
                      <TouchableOpacity key={i} style={styles.examCard} onPress={() => startSession('subject', { subject: sub })}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <MaterialCommunityIcons name="book-open-variant" size={20} color={colors.primary} style={{ marginRight: spacing.m }} />
                          <Text style={styles.examTitle}>{sub}</Text>
                        </View>
                        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textTertiary} />
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </>
            )}
          </View>
        );
      case 'Revision':
        return (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>Revision Center</Text>
            {loading ? <ActivityIndicator size="large" color={colors.primary} /> : (
              <View style={styles.actionGrid}>
                <TouchableOpacity style={[styles.actionCard, { width: '100%', flexDirection: 'row', justifyContent: 'space-between' }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={[styles.iconBox, { backgroundColor: '#ffebee', marginBottom: 0, marginRight: 16 }]}><MaterialCommunityIcons name="close-circle-outline" size={24} color="#d32f2f" /></View>
                    <Text style={[styles.actionTitle, { fontSize: 16 }]}>Needs Revision (Wrong Answers)</Text>
                  </View>
                  <View style={styles.examBadge}><Text style={styles.examBadgeText}>{revisionData?.wrongAnswersCount || 0}</Text></View>
                </TouchableOpacity>

                <TouchableOpacity style={[styles.actionCard, { width: '100%', flexDirection: 'row', justifyContent: 'space-between' }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={[styles.iconBox, { backgroundColor: '#fff3e0', marginBottom: 0, marginRight: 16 }]}><MaterialCommunityIcons name="bookmark-outline" size={24} color="#f57c00" /></View>
                    <Text style={[styles.actionTitle, { fontSize: 16 }]}>Bookmarked Questions</Text>
                  </View>
                  <View style={styles.examBadge}><Text style={[styles.examBadgeText, { color: '#e65100' }]}>{revisionData?.bookmarksCount || 0}</Text></View>
                </TouchableOpacity>
              </View>
            )}
          </View>
        );
      case 'Progress':
      default:
        return (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>Learning Progress</Text>
            {loading ? <ActivityIndicator size="large" color={colors.primary} /> : (
              <View>
                <View style={styles.goalCard}>
                  <Text style={styles.goalTitle}>Overall Analytics</Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 }}>
                    <View style={{ alignItems: 'center' }}>
                      <Text style={{ fontSize: 24, fontWeight: '800', color: colors.primary }}>{progressData?.totalAttempts || 0}</Text>
                      <Text style={{ fontSize: 12, color: colors.textSecondary }}>Sessions</Text>
                    </View>
                    <View style={{ alignItems: 'center' }}>
                      <Text style={{ fontSize: 24, fontWeight: '800', color: '#388e3c' }}>{stats?.stats?.accuracy || 0}%</Text>
                      <Text style={{ fontSize: 12, color: colors.textSecondary }}>Avg. Accuracy</Text>
                    </View>
                    <View style={{ alignItems: 'center' }}>
                      <Text style={{ fontSize: 24, fontWeight: '800', color: '#f57c00' }}>{stats?.stats?.studyHours || '0.0'}h</Text>
                      <Text style={{ fontSize: 12, color: colors.textSecondary }}>Time Spent</Text>
                    </View>
                  </View>
                </View>

                {progressData?.subjectAccuracy?.length > 0 && (
                  <View style={{ marginTop: spacing.m }}>
                    <Text style={[styles.sectionTitle, { fontSize: 16 }]}>Subject Accuracy</Text>
                    {progressData.subjectAccuracy.map((item: any, idx: number) => (
                      <View key={idx} style={styles.examCard}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                          <Text style={styles.examTitle}>{item.subject}</Text>
                          <Text style={{ fontWeight: '700', color: item.accuracy > 70 ? '#388e3c' : item.accuracy > 50 ? '#f57c00' : '#d32f2f' }}>{item.accuracy}%</Text>
                        </View>
                        <View style={styles.progressBarBg}>
                          <View style={[styles.progressBarFill, { width: `${item.accuracy}%`, backgroundColor: item.accuracy > 70 ? '#388e3c' : item.accuracy > 50 ? '#f57c00' : '#d32f2f' }]} />
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}
          </View>
        );
    }
  };

  return (
    <View style={styles.container}>
      {/* Delete Exam Custom Modal */}
      <Modal visible={deleteModalVisible} transparent animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <View style={{ backgroundColor: '#fff', borderRadius: 16, width: '100%', maxWidth: 400, padding: 24, elevation: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#fee2e2', justifyContent: 'center', alignItems: 'center', marginRight: 12 }}>
                <MaterialCommunityIcons name="alert" size={24} color="#ef4444" />
              </View>
              <Text style={{ fontSize: 20, fontWeight: '800', color: '#1f2937' }}>Delete Exam?</Text>
            </View>
            
            <Text style={{ fontSize: 14, color: '#4b5563', marginBottom: 24, lineHeight: 20 }}>
              This action is undoable and everything related to the exam will be lost.
            </Text>
            
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity 
                style={{ flex: 1, paddingVertical: 12, borderRadius: 8, backgroundColor: '#f3f4f6', alignItems: 'center' }} 
                onPress={() => { setDeleteModalVisible(false); setExamToDelete(null); }}
              >
                <Text style={{ color: '#4b5563', fontWeight: '600', fontSize: 15 }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={{ flex: 1, paddingVertical: 12, borderRadius: 8, backgroundColor: '#ef4444', alignItems: 'center' }} 
                onPress={confirmDeleteExam}
                disabled={loading}
              >
                {loading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Delete</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Personal Learning</Text>
          <Text style={styles.headerSubtitle}>Private Workspace</Text>
        </View>
      </View>

      {/* Tabs */}
      <View>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false} 
          style={styles.tabBar}
          contentContainerStyle={styles.tabBarContent}
        >
          {tabs.map(tab => (
            <TouchableOpacity 
              key={tab} 
              style={[styles.tabItem, activeTab === tab && styles.tabItemActive]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
                {tab}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Content */}
      <ScrollView style={styles.contentArea}>
        {renderTabContent()}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f4f6f8',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 18,
    paddingHorizontal: spacing.m,
    paddingBottom: spacing.m,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    padding: spacing.xs,
    marginRight: spacing.s,
  },
  headerTitleContainer: {
    flex: 1,
  },
  headerTitle: {
    ...typography.h6,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  tabBar: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tabBarContent: {
    paddingHorizontal: spacing.s,
  },
  tabItem: {
    paddingVertical: spacing.m,
    paddingHorizontal: spacing.m,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabItemActive: {
    borderBottomColor: colors.primary,
  },
  tabText: {
    ...typography.body,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.primary,
  },
  contentArea: {
    flex: 1,
  },
  tabContent: {
    padding: spacing.l,
    paddingBottom: 100,
  },
  greetingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.l,
  },
  greetingText: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  userName: {
    ...typography.h4,
    color: colors.textPrimary,
    fontWeight: '800',
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff3e0',
    paddingHorizontal: spacing.s,
    paddingVertical: spacing.xs,
    borderRadius: borderRadii.s,
  },
  streakText: {
    ...typography.caption,
    fontWeight: '700',
    color: '#e65100',
    marginLeft: 4,
  },
  goalCard: {
    backgroundColor: '#ffffff',
    borderRadius: borderRadii.m,
    padding: spacing.l,
    marginBottom: spacing.xl,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  goalTitle: {
    ...typography.h6,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.m,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: '#e0e0e0',
    borderRadius: 4,
    marginBottom: spacing.s,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
  goalText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  sectionTitle: {
    ...typography.h5,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.m,
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: spacing.xl,
  },
  actionCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: borderRadii.m,
    padding: spacing.m,
    marginBottom: spacing.m,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.s,
  },
  actionTitle: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statBox: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: borderRadii.m,
    padding: spacing.m,
    marginHorizontal: 4,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  statValue: {
    ...typography.h5,
    fontWeight: '800',
    color: colors.primary,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    marginTop: spacing.xl,
    backgroundColor: '#ffffff',
    borderRadius: borderRadii.m,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyTitle: {
    ...typography.h6,
    color: colors.textPrimary,
    fontWeight: '700',
    marginTop: spacing.m,
    marginBottom: spacing.xs,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: borderRadii.m,
  },
  uploadBtnText: {
    color: '#fff',
    fontWeight: '600',
    marginLeft: 4,
  },
  examCard: {
    backgroundColor: '#fff',
    padding: spacing.m,
    borderRadius: borderRadii.m,
    marginBottom: spacing.m,
    borderWidth: 1,
    borderColor: colors.border,
  },
  examHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  examTitle: {
    ...typography.h6,
    color: colors.textPrimary,
  },
  examBadge: {
    backgroundColor: '#e3f2fd',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: borderRadii.s,
  },
  examBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1565c0',
  },
  examDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.m,
  },
  examActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.m,
  },
  examActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: spacing.l,
  },
  examActionText: {
    fontWeight: '600',
    marginLeft: 4,
  }
});
