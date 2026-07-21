// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Image } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, typography, borderRadii, spacing } from '../../theme';
import api from '../../services/api';

export default function InstitutionAdminDashboard({ user, DashboardHeader }: any) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [space, setSpace] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  
  const [subjects, setSubjects] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [resources, setResources] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);

      const myInstRes = await api.get('/institutions/mine').catch(() => null);
      if (!myInstRes || !myInstRes.data?.data) {
        return; // handle gracefully empty state if user is Admin but no institution created
      }

      const id = myInstRes.data.data._id;
      setSpace(myInstRes.data.data);
      
      const membersRes = await api.get(`/institutions/${id}/members`).catch(() => ({ data: { data: [] } }));
      const allMembers = membersRes.data.data || [];
      setMembers(allMembers);
      
      const [
        dashboardRes, classesRes, subjectsRes, resourcesRes, 
        annRes, reqRes
      ] = await Promise.allSettled([
        api.get(`/institutions/${id}/dashboard`),
        api.get(`/classes?institutionId=${id}`),
        api.get(`/subjects?institutionId=${id}`),
        api.get(`/resources?institutionId=${id}`),
        api.get(`/announcements?institutionId=${id}`),
        api.get(`/institutions/${id}/requests`)
      ]);

      if (dashboardRes.status === 'fulfilled') {
          setStats(dashboardRes.value.data?.data?.stats || {});
          setActivities(dashboardRes.value.data?.data?.activities || []);
      }
      if (classesRes.status === 'fulfilled') setClasses(classesRes.value.data?.data || []);
      if (subjectsRes.status === 'fulfilled') setSubjects(subjectsRes.value.data?.data || []);
      if (resourcesRes.status === 'fulfilled') setResources(resourcesRes.value.data?.data || []);
      if (annRes.status === 'fulfilled') setAnnouncements(annRes.value.data?.data || []);
      if (reqRes.status === 'fulfilled') setRequests(reqRes.value.data?.data || []);

    } catch (error: any) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const navigateToWorkspace = (tab?: string) => {
      if(!space) return;
      router.push(`/learning/space/${space._id}/workspace`);
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!space) {
      return (
          <View style={styles.container}>
              <DashboardHeader title="Admin Dashboard" subtitle="Administration Center" bgColors={['#2c3e50', '#3498db']} />
              <View style={styles.emptyState}>
                  <Text style={styles.emptyText}>No institution found. Please complete the setup wizard.</Text>
              </View>
          </View>
      );
  }

  return (
    <View style={styles.container}>
      <DashboardHeader 
        title="Admin Dashboard"
        subtitle="Institution Administration Center"
        bgColors={['#2c3e50', '#3498db']}
      />

      <ScrollView style={styles.contentArea} contentContainerStyle={{paddingBottom: 100}}>
          


        {/* Institution Overview Card */}
        <View style={styles.overviewCard}>
            <View style={styles.overviewHeader}>
                {space.logo ? (
                    <Image source={{ uri: space.logo }} style={styles.overviewLogo} />
                ) : (
                    <View style={styles.overviewLogoPlaceholder}><Text style={styles.overviewLogoText}>{space.name.charAt(0)}</Text></View>
                )}
                <View style={styles.overviewInfo}>
                    <Text style={styles.overviewTitle}>{space.name}</Text>
                    <View style={styles.badgeRow}>
                        <View style={styles.badge}><Text style={styles.badgeText}>{space.institutionType}</Text></View>
                        <View style={[styles.badge, {backgroundColor: '#e8f5e9'}]}><Text style={[styles.badgeText, {color: '#2e7d32'}]}>{space.status}</Text></View>
                    </View>
                </View>
            </View>
            {space.settings?.academicSession && (
                <View style={styles.sessionRow}>
                    <MaterialCommunityIcons name="calendar-range" size={16} color={colors.textSecondary} />
                    <Text style={styles.sessionText}>Academic Session: {space.settings.academicSession}</Text>
                </View>
            )}
        </View>

        {/* Statistics Grid */}
        <Text style={styles.sectionTitle}>Statistics</Text>
        <View style={styles.statsGrid}>
            <TouchableOpacity style={styles.statBox} onPress={() => navigateToWorkspace()}>
                <View style={[styles.statIconWrap, {backgroundColor: '#e3f2fd'}]}><MaterialCommunityIcons name="human-male-board" size={24} color="#1976d2"/></View>
                <Text style={styles.statValue}>{stats?.totalTeachers || members.filter(m => m.role==='Teacher').length}</Text>
                <Text style={styles.statLabel}>Total Teachers</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.statBox} onPress={() => navigateToWorkspace()}>
                <View style={[styles.statIconWrap, {backgroundColor: '#e8f5e9'}]}><MaterialCommunityIcons name="account-group" size={24} color="#388e3c"/></View>
                <Text style={styles.statValue}>{stats?.totalStudents || members.filter(m => m.role==='Student').length}</Text>
                <Text style={styles.statLabel}>Total Students</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.statBox} onPress={() => navigateToWorkspace()}>
                <View style={[styles.statIconWrap, {backgroundColor: '#fff3e0'}]}><MaterialCommunityIcons name="google-classroom" size={24} color="#f57c00"/></View>
                <Text style={styles.statValue}>{classes.length}</Text>
                <Text style={styles.statLabel}>Total Classes</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.statBox} onPress={() => navigateToWorkspace()}>
                <View style={[styles.statIconWrap, {backgroundColor: '#f3e5f5'}]}><MaterialCommunityIcons name="book-open-variant" size={24} color="#7b1fa2"/></View>
                <Text style={styles.statValue}>{subjects.length}</Text>
                <Text style={styles.statLabel}>Total Subjects</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.statBox} onPress={() => navigateToWorkspace()}>
                <View style={[styles.statIconWrap, {backgroundColor: '#e0f7fa'}]}><MaterialCommunityIcons name="folder-multiple-outline" size={24} color="#00838f"/></View>
                <Text style={styles.statValue}>{resources.length}</Text>
                <Text style={styles.statLabel}>Total Resources</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.statBox} onPress={() => navigateToWorkspace()}>
                <View style={[styles.statIconWrap, {backgroundColor: '#ffebee'}]}><MaterialCommunityIcons name="account-clock" size={24} color="#c62828"/></View>
                <Text style={styles.statValue}>{requests.length}</Text>
                <Text style={styles.statLabel}>Pending Requests</Text>
            </TouchableOpacity>
        </View>

        {/* Quick Insights */}
        <Text style={styles.sectionTitle}>Quick Insights</Text>
        <View style={styles.insightsCard}>
            <View style={styles.insightRow}>
                <Text style={styles.insightLabel}>Today's Active Classes</Text>
                <Text style={styles.insightValue}>{stats?.activeClassesToday || 0}</Text>
            </View>
            <View style={styles.insightRow}>
                <Text style={styles.insightLabel}>Pending Join Requests</Text>
                <Text style={styles.insightValue}>{requests.length}</Text>
            </View>
            <View style={styles.insightRow}>
                <Text style={styles.insightLabel}>Upcoming Deadlines</Text>
                <Text style={styles.insightValue}>0</Text>
            </View>
        </View>



        {/* Recent Activity */}
        <Text style={styles.sectionTitle}>Recent Activity</Text>
        <View style={styles.activityCard}>
            {activities.length === 0 ? (
                <Text style={styles.emptyText}>No recent activity found.</Text>
            ) : (
                activities.map((act, i) => (
                    <View key={i} style={styles.activityItem}>
                        <MaterialCommunityIcons name="history" size={20} color={colors.textSecondary} style={{marginRight: 12}} />
                        <View style={{flex: 1}}>
                            <Text style={styles.activityTitle}>{act.description}</Text>
                            <Text style={styles.activityTime}>{new Date(act.createdAt).toLocaleString()}</Text>
                        </View>
                    </View>
                ))
            )}
        </View>

        {/* Recent Announcements Preview */}
        <Text style={styles.sectionTitle}>Recent Announcements</Text>
        <View style={styles.activityCard}>
            {announcements.slice(0, 3).map((ann, i) => (
                <View key={i} style={styles.activityItem}>
                    <MaterialCommunityIcons name="bullhorn" size={20} color="#7b1fa2" style={{marginRight: 12}} />
                    <View style={{flex: 1}}>
                        <Text style={styles.activityTitle}>{ann.title}</Text>
                        <Text style={styles.activityTime}>{new Date(ann.createdAt).toLocaleDateString()}</Text>
                    </View>
                </View>
            ))}
            {announcements.length === 0 && <Text style={styles.emptyText}>No announcements.</Text>}
            {announcements.length > 0 && (
                <TouchableOpacity style={styles.viewAllBtn} onPress={() => navigateToWorkspace()}>
                    <Text style={styles.viewAllText}>View All Announcements</Text>
                </TouchableOpacity>
            )}
        </View>

        {/* Top Management Entry (Moved to Bottom) */}
        <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Management</Text>
        <View style={styles.topActionsContainer}>
            <TouchableOpacity style={styles.settingsActionCard} onPress={() => router.push('/institution/settings')}>
                <View style={styles.settingsIconWrapper}>
                    <MaterialCommunityIcons name="cog-outline" size={24} color={colors.primary} />
                </View>
                <View style={styles.settingsTextContent}>
                    <Text style={styles.settingsActionTitle}>Institution Settings</Text>
                    <Text style={styles.settingsActionDesc}>Manage policies, permissions, and configurations</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={24} color={colors.textTertiary} />
            </TouchableOpacity>
            
            <TouchableOpacity style={[styles.settingsActionCard, { marginTop: spacing.m }]} onPress={() => router.push(`/learning/space/${space._id}/requests`)}>
                <View style={[styles.settingsIconWrapper, { backgroundColor: '#ffebee' }]}>
                    <MaterialCommunityIcons name="account-clock" size={24} color="#c62828" />
                </View>
                <View style={styles.settingsTextContent}>
                    <Text style={styles.settingsActionTitle}>Pending Requests</Text>
                    <Text style={styles.settingsActionDesc}>Review and approve new member joins</Text>
                </View>
                {requests.length > 0 && (
                    <View style={{ backgroundColor: '#c62828', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12, marginRight: 8 }}>
                        <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{requests.length}</Text>
                    </View>
                )}
                <MaterialCommunityIcons name="chevron-right" size={24} color={colors.textTertiary} />
            </TouchableOpacity>

            <TouchableOpacity style={[styles.settingsActionCard, { marginTop: spacing.m }]} onPress={() => router.push(`/learning/space/${space._id}/rules`)}>
                <View style={[styles.settingsIconWrapper, { backgroundColor: '#e8f5e9' }]}>
                    <MaterialCommunityIcons name="source-branch" size={24} color="#2e7d32" />
                </View>
                <View style={styles.settingsTextContent}>
                    <Text style={styles.settingsActionTitle}>Assignment Engine</Text>
                    <Text style={styles.settingsActionDesc}>Configure automatic class routing rules</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={24} color={colors.textTertiary} />
            </TouchableOpacity>
        </View>

        <View style={{height: 40}} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  contentArea: { padding: spacing.l },
  sectionTitle: { ...typography.h6, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.m, marginTop: spacing.l },
  
  topActionsContainer: { marginBottom: spacing.l },
  settingsActionCard: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: borderRadii.l, padding: spacing.m, alignItems: 'center', elevation: 2, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, shadowOffset: {width: 0, height: 2} },
  settingsIconWrapper: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#f5f7fa', justifyContent: 'center', alignItems: 'center', marginRight: spacing.m },
  settingsTextContent: { flex: 1 },
  settingsActionTitle: { ...typography.h6, color: colors.textPrimary, fontWeight: '800' },
  settingsActionDesc: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },

  overviewCard: { backgroundColor: '#fff', borderRadius: borderRadii.l, padding: spacing.l, elevation: 2, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, shadowOffset: {width: 0, height: 2} },
  overviewHeader: { flexDirection: 'row', alignItems: 'center' },
  overviewLogo: { width: 56, height: 56, borderRadius: 28, marginRight: 16 },
  overviewLogoPlaceholder: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  overviewLogoText: { color: '#fff', fontSize: 24, fontWeight: '800' },
  overviewInfo: { flex: 1 },
  overviewTitle: { ...typography.h5, fontWeight: '800', color: colors.textPrimary, marginBottom: 6 },
  badgeRow: { flexDirection: 'row' },
  badge: { backgroundColor: '#e3f2fd', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, marginRight: 8 },
  badgeText: { color: colors.primary, fontSize: 11, fontWeight: '700' },
  sessionRow: { flexDirection: 'row', alignItems: 'center', marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#f0f0f0' },
  sessionText: { marginLeft: 8, color: colors.textSecondary, fontSize: 13, fontWeight: '600' },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  statBox: { width: '48%', backgroundColor: '#fff', borderRadius: borderRadii.l, padding: spacing.l, marginBottom: spacing.m, alignItems: 'flex-start', elevation: 2, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 5, shadowOffset: {width: 0, height: 2} },
  statIconWrap: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginBottom: spacing.m },
  statValue: { ...typography.h3, color: colors.textPrimary, fontWeight: '800' },
  statLabel: { color: colors.textSecondary, fontSize: 13, fontWeight: '600', marginTop: 4 },

  insightsCard: { backgroundColor: '#fff', borderRadius: borderRadii.l, padding: spacing.m, elevation: 2, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, shadowOffset: {width: 0, height: 2} },
  insightRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  insightLabel: { fontSize: 14, color: colors.textSecondary, fontWeight: '600' },
  insightValue: { fontSize: 16, color: colors.textPrimary, fontWeight: '800' },



  activityCard: { backgroundColor: '#fff', borderRadius: borderRadii.l, padding: spacing.m, elevation: 2, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, shadowOffset: {width: 0, height: 2} },
  activityItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  activityTitle: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  activityTime: { fontSize: 12, color: colors.textSecondary, marginTop: 4 },
  
  viewAllBtn: { alignItems: 'center', paddingVertical: 12, marginTop: 8 },
  viewAllText: { color: colors.primary, fontWeight: '700', fontSize: 14 },

  emptyState: { padding: spacing.xl, alignItems: 'center' },
  emptyText: { color: colors.textSecondary, fontSize: 14, fontWeight: '500' }
});
