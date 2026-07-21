// @ts-nocheck
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { colors, typography, borderRadii, spacing } from '../../theme';
import { Card } from '../../components/common/Card';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import InstitutionAdminDashboard from '../../components/dashboard/InstitutionAdminDashboard';
import StudentDashboard from '../../components/dashboard/StudentDashboard';
import TeacherDashboard from '../../components/dashboard/TeacherDashboard';
import PlatformAdminDashboard from '../../components/dashboard/PlatformAdminDashboard';

export default function HomeScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  // Example placeholders for data
  const [recentActivity, setRecentActivity] = useState<any[]>([]);

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // Common Header component for all roles
  const DashboardHeader = ({ title, subtitle, bgColors, children }: any) => (
    <LinearGradient colors={bgColors} style={styles.headerSection}>
      <View style={styles.headerTop}>
        <View>
          <Text style={styles.greetingText}>{subtitle}</Text>
          <Text style={styles.userName}>{title}</Text>
        </View>
      </View>
      {children}
    </LinearGradient>
  );

  const renderStudentDashboard = () => (
    <StudentDashboard DashboardHeader={DashboardHeader} />
  );

  const renderTeacherDashboard = () => (
    <TeacherDashboard DashboardHeader={DashboardHeader} />
  );

  const renderInstitutionAdminDashboard = () => (
    <InstitutionAdminDashboard user={user} DashboardHeader={DashboardHeader} />
  );

  const renderPlatformAdminDashboard = () => (
    <PlatformAdminDashboard DashboardHeader={DashboardHeader} />
  );

  // Render based on role
  if (user?.globalRole === 'Teacher') return renderTeacherDashboard();
  if (user?.globalRole === 'Institution Admin') return renderInstitutionAdminDashboard();
  if (user?.globalRole === 'Platform Admin') return renderPlatformAdminDashboard();
  
  return renderStudentDashboard(); // Default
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
  headerSection: {
    paddingTop: 60,
    paddingHorizontal: 24,
    paddingBottom: 40,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  headerTop: {
    marginBottom: 16,
  },
  greetingText: {
    ...typography.caption,
    color: 'rgba(255,255,255,0.8)',
    marginBottom: 4,
  },
  userName: {
    ...typography.h3,
    color: '#ffffff',
    fontWeight: '800',
    marginBottom: 4,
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
    color: 'rgba(255,255,255,0.8)',
  },
  quickActionsGrid: {
    marginTop: 10,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  actionBtn: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: borderRadii.m,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  actionBtnFull: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: borderRadii.m,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  actionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  actionBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  actionBtnSubtext: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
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
    ...typography.h4,
    fontWeight: '800',
    color: colors.textPrimary,
    marginTop: 8,
    marginBottom: 4,
  },
  statCardLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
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
  }
});
