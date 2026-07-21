import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii, spacing } from '../../theme';
import { Card } from '../common/Card';
import api from '../../services/api';
import StatisticsWidget from './widgets/StatisticsWidget';
import ActivityTimelineWidget from './widgets/ActivityTimelineWidget';
import SystemHealthWidget from './widgets/SystemHealthWidget';

export default function PlatformAdminDashboard({ DashboardHeader, user }: any) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const response = await api.get('/dashboard/admin');
      setData(response.data.data);
    } catch (error) {
      console.error('Error fetching platform dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading || !data) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const {
    stats,
    institutionOverview,
    pendingInstitutionRequests,
    userAnalytics,
    resourceAnalytics,
    moderationQueue,
    securityAlerts,
    systemHealth,
    recentActivity,
    recentAnnouncements
  } = data;

  return (
    <ScrollView style={styles.container} bounces={false}>
      <DashboardHeader 
        title="Mindovia Platform" 
        subtitle="Global Control Center"
        bgColors={['#37474f', '#546e7a']}
      >
        <View style={styles.platformBadge}>
          <View style={styles.greenDot} />
          <Text style={styles.platformBadgeText}>Production • v2.0.1 • All Services Operational</Text>
        </View>
      </DashboardHeader>

      <View style={styles.contentSection}>
        {/* Global Statistics Using Reusable Widget */}
        <StatisticsWidget title="Global Statistics" data={stats} />

        {/* Institution Overview */}
        <Text style={styles.sectionTitle}>Institution Overview</Text>
        {institutionOverview.length === 0 ? (
          <Card style={styles.emptyStateCard}>
            <MaterialCommunityIcons name="bank-outline" size={32} color={colors.border} />
            <Text style={styles.emptyStateText}>No institutions registered yet.</Text>
          </Card>
        ) : (
          institutionOverview.map((inst: any) => (
            <Card key={inst._id} style={styles.institutionCard}>
              <View style={styles.instHeader}>
                <MaterialCommunityIcons name="bank" size={24} color={colors.primary} style={{ marginRight: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.instTitle}>{inst.name}</Text>
                  <Text style={styles.instSub}>{inst.type || 'Standard Institution'}</Text>
                </View>
                <TouchableOpacity style={styles.btnSmall}>
                  <Text style={styles.btnSmallText}>Manage</Text>
                </TouchableOpacity>
              </View>
            </Card>
          ))
        )}

        {/* Moderation Queue */}
        <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Moderation Queue</Text>
        {moderationQueue.length === 0 ? (
          <Card style={styles.emptyStateCard}>
            <MaterialCommunityIcons name="shield-check" size={32} color="#4caf50" />
            <Text style={styles.emptyStateText}>Great! The platform is running smoothly.</Text>
          </Card>
        ) : (
          moderationQueue.map((report: any) => (
            <Card key={report._id} style={styles.taskCard}>
              <View style={[styles.taskIcon, { backgroundColor: '#ffebee' }]}>
                <MaterialCommunityIcons name="alert" size={20} color="#c62828" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.taskTitle}>Report: {report.reason}</Text>
                <Text style={styles.taskSub}>Reported by {report.reporterId?.displayName || 'User'}</Text>
              </View>
              <TouchableOpacity style={styles.btnAlert}>
                <Text style={styles.btnAlertText}>Review</Text>
              </TouchableOpacity>
            </Card>
          ))
        )}

        {/* User Analytics Using Reusable Widget */}
        <StatisticsWidget title="User Analytics" data={userAnalytics} />
        
        {/* Resource Analytics Using Reusable Widget */}
        <StatisticsWidget title="Resource Analytics" data={resourceAnalytics} />

        {/* Security Alerts */}
        <Text style={[styles.sectionTitle, { marginTop: spacing.m }]}>Security Alerts</Text>
        {securityAlerts.length === 0 ? (
          <Card style={styles.emptyStateCard}>
            <MaterialCommunityIcons name="security" size={32} color="#4caf50" />
            <Text style={styles.emptyStateText}>No active security alerts.</Text>
          </Card>
        ) : (
          <Card style={{ padding: 16 }}>
            {securityAlerts.map((alert: any, index: number) => (
              <View key={index} style={[styles.activityItem, index < securityAlerts.length - 1 && styles.activityBorder]}>
                <MaterialCommunityIcons name="shield-alert-outline" size={24} color="#f44336" style={{ marginRight: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.taskTitle}>{alert.type}</Text>
                  <Text style={styles.taskSub}>IP: {alert.ip}</Text>
                </View>
                <Text style={styles.timeText}>{new Date(alert.timestamp).toLocaleTimeString()}</Text>
              </View>
            ))}
          </Card>
        )}

        {/* System Health Using Reusable Widget */}
        <View style={{ marginTop: spacing.xl }}>
          <SystemHealthWidget healthData={systemHealth} />
        </View>

        {/* Platform Announcements */}
        <ActivityTimelineWidget 
          title="Platform Announcements" 
          activities={recentAnnouncements} 
          emptyMessage="No platform announcements." 
        />

        {/* Recent Activity */}
        <ActivityTimelineWidget 
          title="Live Platform Activity" 
          activities={recentActivity} 
          emptyMessage="No recent activity." 
        />
        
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
  platformBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: borderRadii.m,
    alignSelf: 'flex-start',
  },
  greenDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4caf50',
    marginRight: 8,
  },
  platformBadgeText: {
    ...typography.caption,
    color: '#fff',
    fontWeight: '700',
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
    color: colors.textSecondary,
    fontWeight: '500',
  },
  institutionCard: {
    padding: 16,
    marginBottom: 12,
    backgroundColor: '#fff',
  },
  instHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  instTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  instSub: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  btnSmall: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: borderRadii.s,
  },
  btnSmallText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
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
  btnAlert: {
    backgroundColor: '#c62828',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: borderRadii.s,
  },
  btnAlertText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  activityItem: {
    flexDirection: 'row',
    paddingVertical: 12,
    alignItems: 'center',
  },
  activityBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  timeText: {
    fontSize: 12,
    color: colors.textSecondary,
  }
});
