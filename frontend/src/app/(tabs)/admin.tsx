import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { colors, typography, borderRadii } from '../../theme';
import { Card } from '../../components/common/Card';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function AdminDashboardScreen() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  useEffect(() => {
    // This tab is only hidden from non-admins by the tab-bar config, which doesn't
    // stop direct navigation (e.g. typing the URL on the web build) — guard here too.
    if (!authLoading && user?.globalRole !== 'Platform Admin') {
      router.replace('/(tabs)');
    }
  }, [authLoading, user, router]);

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
  
  const sections = [
    { title: 'Exams', icon: 'clipboard-text-outline', route: '/(admin)/papers' },
    { title: 'Users', icon: 'account-group-outline', route: '/(admin)/users' },
    { title: 'Settings', icon: 'cog-outline', route: '/(admin)/settings' }
  ];

  if (authLoading || user?.globalRole !== 'Platform Admin') {
    return null;
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Admin Panel</Text>
        <Text style={styles.headerSubtitle}>System Overview & Management</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {loading ? (
          <View style={{ height: 100, justifyContent: 'center', alignItems: 'center' }}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <View style={styles.statsGrid}>
            <Card style={styles.statCard}>
              <Text style={styles.statNumber}>{stats.totalUsers}</Text>
              <Text style={styles.statLabel}>Total Users</Text>
            </Card>
            <Card style={styles.statCard}>
              <Text style={styles.statNumber}>{stats.totalExams}</Text>
              <Text style={styles.statLabel}>Total Exams</Text>
            </Card>
            <Card style={styles.statCard}>
              <Text style={styles.statNumber}>{stats.totalAttempts}</Text>
              <Text style={styles.statLabel}>Test Attempts</Text>
            </Card>
            <Card style={styles.statCard}>
              <Text style={styles.statNumber}>{stats.totalQuestions}</Text>
              <Text style={styles.statLabel}>Questions</Text>
            </Card>
          </View>
        )}

        <Text style={styles.sectionTitle}>Management Modules</Text>
        {sections.map(section => (
          <TouchableOpacity 
            key={section.title} 
            style={styles.menuItem}
            onPress={() => router.push(section.route as any)}
          >
            <View style={styles.menuIconContainer}>
              <MaterialCommunityIcons name={section.icon as any} size={24} color={colors.primary} />
            </View>
            <Text style={styles.menuText}>{section.title}</Text>
            <MaterialCommunityIcons name="chevron-right" size={24} color={colors.textSecondary} />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { padding: 24, backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: colors.border },
  headerTitle: { ...typography.h3, color: colors.primaryDark, fontWeight: '800' },
  headerSubtitle: { ...typography.caption, color: colors.textSecondary, marginTop: 4 },
  scrollContent: { padding: 20 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 24 },
  statCard: { width: '48%', padding: 16, marginBottom: 12, alignItems: 'center' },
  statNumber: { fontSize: 24, fontWeight: '800', color: colors.primary, marginBottom: 4 },
  statLabel: { fontSize: 12, color: colors.textSecondary, fontWeight: '600' },
  sectionTitle: { ...typography.h4, color: colors.textPrimary, fontWeight: '700', marginBottom: 12 },
  menuItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffffff', padding: 16, borderRadius: borderRadii.m, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  menuIconContainer: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#e3f2fd', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  menuText: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.textPrimary }
});
