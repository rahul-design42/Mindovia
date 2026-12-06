import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, typography, borderRadii } from '../../theme';
import { Card } from '../../components/common/Card';
import { useAuth } from '../../context/AuthContext';

export default function ModeratorDashboardScreen() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  useEffect(() => {
    // This tab is only hidden from non-admins by the tab-bar config, which doesn't
    // stop direct navigation (e.g. typing the URL on the web build) — guard here too.
    if (!authLoading && user?.globalRole !== 'Platform Admin') {
      router.replace('/(tabs)');
    }
  }, [authLoading, user, router]);

  if (authLoading || user?.globalRole !== 'Platform Admin') {
    return null;
  }

  const sections = [
    { title: 'Pending Reviews', icon: 'file-clock-outline', route: '/(moderator)/pending' },
    { title: 'Approved Questions', icon: 'check-decagram-outline', route: '/(moderator)/approved' },
    { title: 'Rejected Questions', icon: 'close-octagon-outline', route: '/(moderator)/rejected' },
    { title: 'Published Papers', icon: 'file-document-check-outline', route: '/(moderator)/published' }
  ];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Moderator Panel</Text>
        <Text style={styles.headerSubtitle}>Content Moderation Queue</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.sectionTitle}>Task Queues</Text>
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
  sectionTitle: { ...typography.h4, color: colors.textPrimary, fontWeight: '700', marginBottom: 12 },
  menuItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffffff', padding: 16, borderRadius: borderRadii.m, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  menuIconContainer: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#e3f2fd', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  menuText: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.textPrimary }
});
