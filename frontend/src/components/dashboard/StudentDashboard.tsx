import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Image } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { colors, typography, borderRadii, spacing } from '../../theme';
import { Card } from '../common/Card';
import api from '../../services/api';

export default function StudentDashboard({ DashboardHeader }: any) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const response = await api.get('/dashboard/student');
      setData(response.data.data);
    } catch (error) {
      console.log('Error fetching student dashboard:', error);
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
    user, dailyGoal, upcomingTests, pendingAssignments, announcements, 
    activities, bookmarks, performance, recommendations, communityHighlights
  } = data;

  return (
    <ScrollView style={styles.container} bounces={false}>
      <DashboardHeader 
        title={user?.displayName || 'Student'} 
        subtitle={getGreeting()}
        bgColors={['#03045e', '#0077b6']}
      >
        <View style={styles.aspirantBadge}>
          <View style={styles.greenDot} />
          <Text style={styles.aspirantText}>{user?.targetExamination || 'Exam Preparation'}</Text>
          <View style={{ marginLeft: 'auto', flexDirection: 'row', alignItems: 'center' }}>
            <MaterialCommunityIcons name="fire" size={16} color="#FF9800" style={{ marginRight: 4 }} />
            <Text style={{ color: '#fff', fontWeight: 'bold' }}>{user?.streak || 0} Day Streak</Text>
          </View>
        </View>
        
        {/* Daily Motivation / Goal */}
        <View style={styles.goalContainer}>
          <Text style={styles.goalTitle}>Today's Study Goal</Text>
          <Text style={styles.goalText}>{dailyGoal.target}</Text>
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${dailyGoal.progress}%` }]} />
          </View>
          <Text style={styles.goalProgressText}>{dailyGoal.progress}% Complete</Text>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActionsGrid}>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false} 
            contentContainerStyle={{ gap: 12, paddingRight: 12 }}
            snapToInterval={152}
            decelerationRate="fast"
          >
            {data.quickActions?.map((action: any, index: number) => (
              <TouchableOpacity key={index} style={[styles.actionBtn, { marginRight: 0 }]} onPress={() => router.push(action.route || '/learning')}>
                <View style={[styles.actionIconContainer, { backgroundColor: action.bgColor || '#e3f2fd' }]}>
                  <MaterialCommunityIcons name={action.icon || 'star'} size={24} color={action.iconColor || '#1565c0'} />
                </View>
                <Text style={styles.actionBtnText}>{action.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </DashboardHeader>

      <View style={styles.contentSection}>
        {/* Performance Summary */}
        <Text style={styles.sectionTitle}>Learning Progress</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statCardValue}>{performance.testsCompleted}</Text>
            <Text style={styles.statCardLabel}>Tests Done</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statCardValue}>{performance.averageScore === '--' ? '--' : `${performance.averageScore}%`}</Text>
            <Text style={styles.statCardLabel}>Avg Score</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statCardValue}>{performance.accuracy}%</Text>
            <Text style={styles.statCardLabel}>Accuracy</Text>
          </View>
        </View>
        
        {(!performance.weakAreas || performance.weakAreas.length === 0) ? (
          <Card style={[styles.emptyStateCard, { marginTop: 16 }]}>
            <MaterialCommunityIcons name="chart-bar" size={32} color={colors.border} />
            <Text style={[styles.emptyStateText, { textAlign: 'center' }]}>Complete a few practice sessions to generate personalized insights.</Text>
          </Card>
        ) : (
          <View style={styles.weakAreasContainer}>
            <Text style={styles.weakAreasTitle}>Weak Areas to focus on:</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}>
              {performance.weakAreas.map((area: string, i: number) => (
                <View key={i} style={styles.weakAreaTag}>
                  <Text style={styles.weakAreaText}>{area}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Recommended Practice */}
        <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Recommended Practice</Text>
        {(!recommendations || recommendations.length === 0) ? (
          <Card style={styles.emptyStateCard}>
            <MaterialCommunityIcons name="lightbulb-on-outline" size={32} color={colors.border} />
            <Text style={[styles.emptyStateText, { textAlign: 'center' }]}>We're learning your study patterns. Practice a few tests to receive recommendations.</Text>
          </Card>
        ) : (
          recommendations.map((rec: any, index: number) => (
            <TouchableOpacity key={index} style={styles.recommendationCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.recTitle}>{rec.subject}</Text>
                <Text style={styles.recSub}>{rec.questions} Questions • {rec.difficulty}</Text>
              </View>
              <MaterialCommunityIcons name="play-circle" size={32} color={colors.primary} />
            </TouchableOpacity>
          ))
        )}

        {/* Upcoming Tests */}
        <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Upcoming Tests</Text>
        {(!upcomingTests || upcomingTests.length === 0) ? (
          <Card style={styles.emptyStateCard}>
            <MaterialCommunityIcons name="clipboard-check-outline" size={32} color={colors.border} />
            <Text style={[styles.emptyStateText, { textAlign: 'center' }]}>No upcoming tests. Explore Personal Learning.</Text>
          </Card>
        ) : (
          upcomingTests.map((test: any) => (
            <Card key={test._id} style={styles.listCard}>
              <View style={styles.listCardIcon}>
                <MaterialCommunityIcons name="file-document-edit" size={24} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.listCardTitle}>{test.title}</Text>
                <Text style={styles.listCardSub}>{test.subjectId?.name || 'General'} • {test.duration} mins</Text>
              </View>
              <TouchableOpacity style={styles.attemptBtn} onPress={() => router.push(`/test/${test._id}/instructions`)}>
                <Text style={styles.attemptBtnText}>Attempt</Text>
              </TouchableOpacity>
            </Card>
          ))
        )}

        {/* Pending Assignments */}
        <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Pending Assignments</Text>
        {(!pendingAssignments || pendingAssignments.length === 0) ? (
          <Card style={styles.emptyStateCard}>
            <MaterialCommunityIcons name="file-document-outline" size={32} color={colors.border} />
            <Text style={[styles.emptyStateText, { textAlign: 'center' }]}>No pending assignments. You're all caught up.</Text>
          </Card>
        ) : (
          pendingAssignments.map((assignment: any) => (
            <Card key={assignment._id} style={styles.listCard}>
              <View style={[styles.listCardIcon, { backgroundColor: '#fbe9e7' }]}>
                <MaterialCommunityIcons name="file-document" size={24} color="#d84315" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.listCardTitle}>{assignment.title}</Text>
                <Text style={styles.listCardSub}>Due: {assignment.deadline ? new Date(assignment.deadline).toLocaleDateString() : 'No Deadline'}</Text>
              </View>
            </Card>
          ))
        )}

        {/* Teacher Announcements */}
        <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Teacher Announcements</Text>
        {announcements.length === 0 ? (
          <Card style={styles.emptyStateCard}>
            <MaterialCommunityIcons name="bullhorn-outline" size={32} color={colors.border} />
            <Text style={styles.emptyStateText}>No new announcements.</Text>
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
                  <Text style={styles.activityAuthor}>- {ann.authorId?.displayName}</Text>
                </View>
              </View>
            ))}
          </Card>
        )}

        {/* Recent Activity */}
        <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Institution Updates</Text>
        {activities.length === 0 ? (
          <Card style={styles.emptyStateCard}>
            <MaterialCommunityIcons name="history" size={32} color={colors.border} />
            <Text style={styles.emptyStateText}>No recent updates.</Text>
          </Card>
        ) : (
          <Card style={{ padding: 16 }}>
            {activities.map((act: any, index: number) => (
              <View key={act._id} style={[styles.activityItem, index < activities.length - 1 && styles.activityBorder]}>
                <View style={styles.activityIcon}>
                  <MaterialCommunityIcons name="lightning-bolt" size={20} color={colors.primary} />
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

        {/* Bookmarks */}
        {bookmarks.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Recent Bookmarks</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              {bookmarks.map((bm: any, index: number) => (
                <View key={index} style={styles.bookmarkCard}>
                  <MaterialCommunityIcons name="bookmark" size={16} color={colors.primary} style={{ marginRight: 6 }} />
                  <Text style={styles.bookmarkText} numberOfLines={1}>Bookmark {index + 1}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {/* Community Highlights */}
        {communityHighlights.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Community Highlights</Text>
            <Card style={{ padding: 16 }}>
              {communityHighlights.map((hl: any, index: number) => (
                <View key={index} style={[styles.activityItem, index < communityHighlights.length - 1 && styles.activityBorder]}>
                  <MaterialCommunityIcons name="forum-outline" size={20} color={colors.textSecondary} style={{ marginRight: 12 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.activityTitle}>{hl.type}</Text>
                    <Text style={styles.activityDesc}>{hl.text}</Text>
                  </View>
                </View>
              ))}
            </Card>
          </>
        )}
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
  aspirantBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  greenDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#20c997',
    marginRight: 6,
  },
  aspirantText: {
    ...typography.caption,
    color: 'rgba(255,255,255,0.9)',
    fontWeight: '600',
  },
  goalContainer: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    padding: 16,
    borderRadius: borderRadii.m,
    marginBottom: 16,
  },
  goalTitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  goalText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 3,
    marginBottom: 8,
  },
  progressBarFill: {
    height: 6,
    backgroundColor: '#4caf50',
    borderRadius: 3,
  },
  goalProgressText: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'right',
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
    width: 140,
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
    fontSize: 13,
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
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: borderRadii.m,
    padding: 16,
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
  weakAreasContainer: {
    marginTop: 16,
    padding: 16,
    backgroundColor: '#fff',
    borderRadius: borderRadii.m,
  },
  weakAreasTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  weakAreaTag: {
    backgroundColor: '#ffebee',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
  },
  weakAreaText: {
    color: '#d32f2f',
    fontSize: 12,
    fontWeight: '600',
  },
  recommendationCard: {
    backgroundColor: '#fff',
    borderRadius: borderRadii.m,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
  },
  recTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  recSub: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  listCard: {
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  listCardIcon: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#e8eaf6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  listCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  listCardSub: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  attemptBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: borderRadii.s,
  },
  attemptBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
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
    color: colors.textSecondary,
    fontWeight: '500',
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
  activityAuthor: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 4,
    fontStyle: 'italic',
  },
  activityTime: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  bookmarkCard: {
    backgroundColor: '#fff',
    borderRadius: borderRadii.s,
    padding: 12,
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  bookmarkText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    flex: 1,
  }
});
