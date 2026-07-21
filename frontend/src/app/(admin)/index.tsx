import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { colors, typography, borderRadii } from '../../theme';
import { Card } from '../../components/common/Card';
import api from '../../services/api';

export default function AdminDashboardScreen() {
  const router = useRouter();
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalExams: 0,
    totalAttempts: 0,
    totalQuestions: 0
  });
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      const fetchStats = async () => {
        try {
          const res = await api.get('/users/admin/dashboard-stats');
          setStats(res.data.data);
        } catch (err) {
          console.error(err);
        } finally {
          setLoading(false);
        }
      };
      fetchStats();
    }, [])
  );

  const adminModules = [
    {
      title: 'Exam Management',
      icon: 'file-document-edit',
      color: '#1565c0',
      description: 'Import new JSON exams, view all uploaded exams, and edit questions.',
      route: '/(admin)/papers'
    },
    {
      title: 'User Management',
      icon: 'account-group',
      color: '#ef6c00',
      description: 'View all registered users and analyze their test attempts and marks.',
      route: '/(admin)/users'
    },
    {
      title: 'Admin Settings',
      icon: 'cog',
      color: '#424242',
      description: 'Configure application preferences, security, and payment gateways.',
      route: '/(admin)/settings'
    }
  ];

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} bounces={false}>
        
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Admin Panel</Text>
          <Text style={styles.headerSubtitle}>Manage platform content and users.</Text>
        </View>

        {loading ? (
          <View style={{ height: 100, justifyContent: 'center', alignItems: 'center' }}>
             <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <View style={styles.statsGrid}>
            <Card style={styles.statBox}>
              <Text style={styles.statNum}>{stats.totalUsers}</Text>
              <Text style={styles.statLabel}>Total Users</Text>
            </Card>
            <Card style={styles.statBox}>
              <Text style={styles.statNum}>{stats.totalExams}</Text>
              <Text style={styles.statLabel}>Total Exams</Text>
            </Card>
            <Card style={styles.statBox}>
              <Text style={styles.statNum}>{stats.totalAttempts}</Text>
              <Text style={styles.statLabel}>Test Attempts</Text>
            </Card>
            <Card style={styles.statBox}>
              <Text style={styles.statNum}>{stats.totalQuestions}</Text>
              <Text style={styles.statLabel}>Questions</Text>
            </Card>
          </View>
        )}

        <Text style={styles.sectionTitle}>Modules</Text>
        
        {adminModules.map((module, idx) => (
          <TouchableOpacity key={idx} onPress={() => router.push(module.route as any)}>
            <Card style={styles.moduleCard}>
              <View style={styles.moduleHeader}>
                <View style={[styles.moduleIconBg, { backgroundColor: `${module.color}15` }]}>
                  <MaterialCommunityIcons name={module.icon as any} size={28} color={module.color} />
                </View>
                <View style={styles.moduleInfo}>
                  <Text style={styles.moduleTitle}>{module.title}</Text>
                  <Text style={styles.moduleDesc}>{module.description}</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={24} color={colors.textSecondary} />
              </View>
            </Card>
          </TouchableOpacity>
        ))}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f4f6f8',
  },
  scrollContent: {
    padding: 20,
    paddingTop: 60
  },
  header: {
    marginBottom: 24,
  },
  headerTitle: {
    ...typography.h2,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  headerSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: 4,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  statBox: {
    width: '48%',
    alignItems: 'center',
    padding: 16,
    marginBottom: 16,
  },
  statNum: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
    textAlign: 'center',
  },
  sectionTitle: {
    ...typography.h4,
    fontWeight: '800',
    color: colors.primaryDark,
    marginBottom: 16,
  },
  moduleCard: {
    padding: 20,
    marginBottom: 16,
  },
  moduleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  moduleIconBg: {
    width: 56,
    height: 56,
    borderRadius: borderRadii.m,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  moduleInfo: {
    flex: 1,
  },
  moduleTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  moduleDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  }
});
