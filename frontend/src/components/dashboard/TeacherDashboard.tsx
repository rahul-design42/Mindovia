import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, typography, borderRadii, spacing } from '../../theme';
import { Card } from '../common/Card';
import api from '../../services/api';

export default function TeacherDashboard({ DashboardHeader }: any) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const response = await api.get('/dashboard/teacher');
      setData(response.data.data);
    } catch (error) {
      console.error('Error fetching teacher dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning,';
    if (hour < 17) return 'Good Afternoon,';
    if (hour < 20) return 'Good Evening,';
    return 'Good Night,';
  };

  if (loading || !data) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const {
    user, todayClasses, pendingEvaluations, drafts, studentActivity, 
    institutionUpdates, announcements, recentResources, analytics, classPerformance
  } = data;

  return (
    <ScrollView style={styles.container} bounces={false}>
      <DashboardHeader 
        title={user?.displayName || 'Educator'} 
        subtitle={getGreeting()}
        bgColors={['#2e7d32', '#4caf50']}
      >
        <View style={styles.summaryBadge}>
          <MaterialCommunityIcons name="calendar-check" size={20} color="#fff" style={{ marginRight: 8 }} />
          <Text style={styles.summaryText}>You have {todayClasses.length} classes today.</Text>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActionsGrid}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -24, paddingHorizontal: 24 }}>
            <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/learning')}>
              <View style={[styles.actionIconContainer, { backgroundColor: '#e8f5e9' }]}>
                <MaterialCommunityIcons name="file-document-edit" size={24} color="#2e7d32" />
              </View>
              <Text style={styles.actionBtnText}>Create Test</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/learning')}>
              <View style={[styles.actionIconContainer, { backgroundColor: '#e3f2fd' }]}>
                <MaterialCommunityIcons name="upload" size={24} color="#1565c0" />
              </View>
              <Text style={styles.actionBtnText}>Upload Resource</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/learning')}>
              <View style={[styles.actionIconContainer, { backgroundColor: '#fff3e0' }]}>
                <MaterialCommunityIcons name="clipboard-text" size={24} color="#ef6c00" />
              </View>
              <Text style={styles.actionBtnText}>Create Assignment</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/learning')}>
              <View style={[styles.actionIconContainer, { backgroundColor: '#f3e5f5' }]}>
                <MaterialCommunityIcons name="bullhorn" size={24} color="#9c27b0" />
              </View>
              <Text style={styles.actionBtnText}>Publish Announcement</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </DashboardHeader>

      <View style={styles.contentSection}>
        {/* Pending Tasks */}
        <Text style={styles.sectionTitle}>Pending Tasks</Text>
        {pendingEvaluations.assignments.length === 0 && pendingEvaluations.tests.length === 0 ? (
          <Card style={styles.emptyStateCard}>
            <MaterialCommunityIcons name="check-decagram" size={32} color={colors.primary} />
            <Text style={styles.emptyStateText}>Great work! You're all caught up.</Text>
          </Card>
        ) : (
          <View>
            {pendingEvaluations.assignments.map((assignment: any) => (
              <Card key={assignment._id} style={styles.taskCard}>
                <View style={[styles.taskIcon, { backgroundColor: '#ffebee' }]}>
                  <MaterialCommunityIcons name="file-document" size={20} color="#c62828" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.taskTitle}>Review Assignment</Text>
                  <Text style={styles.taskSub}>{assignment.title}</Text>
                </View>
                <TouchableOpacity style={styles.taskBtn} onPress={() => router.push('/learning')}>
                  <Text style={styles.taskBtnText}>Review</Text>
                </TouchableOpacity>
              </Card>
            ))}
            {pendingEvaluations.tests.map((test: any) => (
              <Card key={test._id} style={styles.taskCard}>
                <View style={[styles.taskIcon, { backgroundColor: '#fff8e1' }]}>
                  <MaterialCommunityIcons name="file-document-edit" size={20} color="#ff8f00" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.taskTitle}>Evaluate Test</Text>
                  <Text style={styles.taskSub}>{test.title}</Text>
                </View>
                <TouchableOpacity style={styles.taskBtn} onPress={() => router.push('/learning')}>
                  <Text style={styles.taskBtnText}>Evaluate</Text>
                </TouchableOpacity>
              </Card>
            ))}
          </View>
        )}

        {/* Today's Classes */}
        <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Today's Classes</Text>
        {todayClasses.length === 0 ? (
          <Card style={styles.emptyStateCard}>
            <MaterialCommunityIcons name="calendar-blank" size={32} color={colors.border} />
            <Text style={styles.emptyStateText}>You don't have any classes today.</Text>
            <Text style={styles.emptyStateSubtext}>Create one from the Learning module.</Text>
          </Card>
        ) : (
          todayClasses.map((cls: any) => (
            <Card key={cls._id} style={styles.classCard}>
              <View style={styles.classHeader}>
                <Text style={styles.className}>{cls.name}</Text>
                <View style={[styles.classBadge, cls.status === 'Running' ? styles.badgeRunning : styles.badgeUpcoming]}>
                  <Text style={[styles.classBadgeText, cls.status === 'Running' ? styles.badgeTextRunning : styles.badgeTextUpcoming]}>
                    {cls.status}
                  </Text>
                </View>
              </View>
              <View style={styles.classDetails}>
                <MaterialCommunityIcons name="clock-outline" size={16} color={colors.textSecondary} />
                <Text style={styles.classTime}>{cls.time}</Text>
                <MaterialCommunityIcons name="account-group" size={16} color={colors.textSecondary} style={{ marginLeft: 16 }} />
                <Text style={styles.classTime}>{cls.studentCount} Students</Text>
              </View>
              <View style={styles.classActions}>
                <TouchableOpacity style={styles.classBtnPrimary} onPress={() => router.push('/learning')}>
                  <Text style={styles.classBtnPrimaryText}>Open Class</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.classBtnSecondary} onPress={() => router.push('/learning')}>
                  <Text style={styles.classBtnSecondaryText}>Resources</Text>
                </TouchableOpacity>
              </View>
            </Card>
          ))
        )}

        {/* Teacher Analytics */}
        <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Teacher Analytics</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statCardValue}>{analytics.classesManaged}</Text>
            <Text style={styles.statCardLabel}>Classes</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statCardValue}>{analytics.totalStudents}</Text>
            <Text style={styles.statCardLabel}>Students</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statCardValue}>{analytics.totalResources}</Text>
            <Text style={styles.statCardLabel}>Resources</Text>
          </View>
        </View>
        <View style={[styles.statsGrid, { marginTop: 12 }]}>
          <View style={styles.statCard}>
            <Text style={styles.statCardValue}>{analytics.totalTests}</Text>
            <Text style={styles.statCardLabel}>Tests Published</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statCardValue}>{analytics.totalAssignments}</Text>
            <Text style={styles.statCardLabel}>Assignments</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statCardValue}>{classPerformance.passRate}%</Text>
            <Text style={styles.statCardLabel}>Avg Pass Rate</Text>
          </View>
        </View>

        {/* Student Activity Feed */}
        <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Student Activity</Text>
        {studentActivity.length === 0 ? (
          <Card style={styles.emptyStateCard}>
            <MaterialCommunityIcons name="history" size={32} color={colors.border} />
            <Text style={styles.emptyStateText}>No recent student activity.</Text>
          </Card>
        ) : (
          <Card style={{ padding: 16 }}>
            {studentActivity.map((act: any, index: number) => (
              <View key={act._id} style={[styles.activityItem, index < studentActivity.length - 1 && styles.activityBorder]}>
                <View style={[styles.activityIcon, { backgroundColor: '#e3f2fd' }]}>
                  <MaterialCommunityIcons name="account-school" size={20} color="#1565c0" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.activityTitle}>{act.type}</Text>
                  <Text style={styles.activityDesc}>{act.description}</Text>
                </View>
                <Text style={styles.activityTime}>
                  {new Date(act.createdAt).toLocaleDateString()}
                </Text>
              </View>
            ))}
          </Card>
        )}

        {/* Draft Content */}
        {drafts.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Draft Content</Text>
            {drafts.map((draft: any) => (
              <Card key={draft._id} style={styles.taskCard}>
                <View style={[styles.taskIcon, { backgroundColor: '#f5f5f5' }]}>
                  <MaterialCommunityIcons name="file-hidden" size={20} color="#757575" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.taskTitle}>Draft {draft.resourceType}</Text>
                  <Text style={styles.taskSub}>{draft.title}</Text>
                </View>
                <TouchableOpacity style={styles.taskBtnSecondary} onPress={() => router.push('/learning')}>
                  <Text style={styles.taskBtnSecondaryText}>Resume</Text>
                </TouchableOpacity>
              </Card>
            ))}
          </>
        )}

        {/* Recent Announcements */}
        <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Recent Announcements</Text>
        {announcements.length === 0 ? (
          <Card style={styles.emptyStateCard}>
            <MaterialCommunityIcons name="bullhorn-outline" size={32} color={colors.border} />
            <Text style={styles.emptyStateText}>No announcements yet.</Text>
          </Card>
        ) : (
          <Card style={{ padding: 16 }}>
            {announcements.map((ann: any, index: number) => (
              <View key={ann._id} style={[styles.activityItem, index < announcements.length - 1 && styles.activityBorder]}>
                <View style={[styles.activityIcon, { backgroundColor: '#f3e5f5' }]}>
                  <MaterialCommunityIcons name="bullhorn" size={20} color="#9c27b0" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.activityTitle}>{ann.title}</Text>
                  <Text style={styles.activityDesc}>{ann.message}</Text>
                </View>
                <Text style={styles.activityTime}>
                  {new Date(ann.createdAt).toLocaleDateString()}
                </Text>
              </View>
            ))}
          </Card>
        )}

        {/* Institution Updates */}
        {institutionUpdates.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Institution Updates</Text>
            <Card style={{ padding: 16 }}>
              {institutionUpdates.map((act: any, index: number) => (
                <View key={act._id} style={[styles.activityItem, index < institutionUpdates.length - 1 && styles.activityBorder]}>
                  <View style={[styles.activityIcon, { backgroundColor: '#e8f5e9' }]}>
                    <MaterialCommunityIcons name="bank" size={20} color="#2e7d32" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.activityTitle}>{act.type}</Text>
                    <Text style={styles.activityDesc}>{act.description}</Text>
                  </View>
                  <Text style={styles.activityTime}>
                    {new Date(act.createdAt).toLocaleDateString()}
                  </Text>
                </View>
              ))}
            </Card>
          </>
        )}

        {/* Class Health / Performance Snippet */}
        <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Class Health Overview</Text>
        <Card style={styles.healthCard}>
          <MaterialCommunityIcons name="chart-bell-curve-cumulative" size={32} color={colors.primary} />
          <View style={{ marginLeft: 16, flex: 1 }}>
            <Text style={styles.healthTitle}>Performance is Stable</Text>
            <Text style={styles.healthSub}>Average score is {classPerformance.averageScore}% with a {classPerformance.completionRate}% completion rate. Keep it up!</Text>
          </View>
        </Card>
        <View style={{ height: 40 }} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f4f6f8',
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  summaryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: borderRadii.m,
    alignSelf: 'flex-start',
  },
  summaryText: {
    ...typography.caption,
    color: '#fff',
    fontWeight: '600',
  },
  quickActionsGrid: {
    marginTop: 10,
  },
  actionBtn: {
    backgroundColor: '#ffffff',
    borderRadius: borderRadii.m,
    padding: 16,
    marginRight: 12,
    alignItems: 'center',
    width: 130,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  actionIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  contentSection: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 100,
  },
  sectionTitle: {
    ...typography.h5,
    color: colors.textPrimary,
    fontWeight: '800',
    marginBottom: 16,
  },
  emptyStateCard: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  emptyStateText: {
    marginTop: 12,
    fontSize: 14,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  emptyStateSubtext: {
    marginTop: 4,
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  taskCard: {
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  taskIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  taskTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  taskSub: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  taskBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: borderRadii.s,
  },
  taskBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  taskBtnSecondary: {
    backgroundColor: '#e0e0e0',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: borderRadii.s,
  },
  taskBtnSecondaryText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  classCard: {
    padding: 16,
    marginBottom: 12,
    backgroundColor: '#fff',
  },
  classHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  className: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  classBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeRunning: {
    backgroundColor: '#e8f5e9',
  },
  badgeUpcoming: {
    backgroundColor: '#e3f2fd',
  },
  classBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  badgeTextRunning: {
    color: '#2e7d32',
  },
  badgeTextUpcoming: {
    color: '#1565c0',
  },
  classDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  classTime: {
    fontSize: 13,
    color: colors.textSecondary,
    marginLeft: 6,
  },
  classActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
  },
  classBtnPrimary: {
    flex: 1,
    backgroundColor: colors.primary,
    paddingVertical: 10,
    borderRadius: borderRadii.s,
    alignItems: 'center',
    marginRight: 8,
  },
  classBtnPrimaryText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  classBtnSecondary: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    paddingVertical: 10,
    borderRadius: borderRadii.s,
    alignItems: 'center',
  },
  classBtnSecondaryText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: borderRadii.m,
    padding: 12,
    marginHorizontal: 4,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  statCardValue: {
    ...typography.h3,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  statCardLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  activityItem: {
    flexDirection: 'row',
    paddingVertical: 12,
  },
  activityBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  activityIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#e3f2fd',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  activityTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  activityDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  activityTime: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  healthCard: {
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  healthTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  healthSub: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  }
});
