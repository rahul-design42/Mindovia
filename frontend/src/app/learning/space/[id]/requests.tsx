import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii, spacing } from '../../../../theme';
import api from '../../../../services/api';

export default function PendingRequestsScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState<any[]>([]);

  useEffect(() => {
    fetchRequests();
  }, [id]);

  const fetchRequests = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/institutions/${id}/requests`);
      if (res.data?.success) {
        setRequests(res.data.data);
      }
    } catch (error) {
      console.error('Error fetching requests:', error);
      Alert.alert('Error', 'Failed to load requests');
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (requestId: string, action: 'approve' | 'reject') => {
    try {
      await api.post(`/institutions/${id}/requests/${requestId}/${action}`);
      Alert.alert('Success', `Request ${action}d successfully`);
      fetchRequests();
    } catch (e: any) {
      Alert.alert('Error', e.response?.data?.message || `Failed to ${action} request`);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Pending Requests</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {requests.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="account-clock" size={64} color={colors.textTertiary} />
            <Text style={styles.emptyText}>No pending requests found.</Text>
          </View>
        ) : (
          requests.map(req => (
            <View key={req._id} style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.userInfo}>
                  <Text style={styles.userName}>{req.user?.displayName || req.user?.username}</Text>
                  <Text style={styles.userEmail}>{req.user?.email}</Text>
                </View>
                <View style={[styles.badge, req.role === 'Teacher' ? styles.badgeTeacher : styles.badgeStudent]}>
                  <Text style={styles.badgeText}>{req.role}</Text>
                </View>
              </View>

              {req.submittedData && Object.keys(req.submittedData).length > 0 && (
                <View style={styles.dataContainer}>
                  <Text style={styles.dataTitle}>Submitted Details:</Text>
                  {Object.entries(req.submittedData).map(([key, val]) => (
                    <View key={key} style={styles.dataRow}>
                      <Text style={styles.dataKey}>{key}:</Text>
                      <Text style={styles.dataValue}>{String(val)}</Text>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.actionRow}>
                <TouchableOpacity 
                  style={[styles.actionBtn, styles.rejectBtn]} 
                  onPress={() => handleAction(req._id, 'reject')}
                >
                  <MaterialCommunityIcons name="close" size={20} color={colors.error || '#ef4444'} />
                  <Text style={[styles.actionBtnText, { color: colors.error || '#ef4444' }]}>Reject</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.actionBtn, styles.approveBtn]} 
                  onPress={() => handleAction(req._id, 'approve')}
                >
                  <MaterialCommunityIcons name="check" size={20} color="#fff" />
                  <Text style={[styles.actionBtnText, { color: '#fff' }]}>Approve</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 60, paddingHorizontal: spacing.m, paddingBottom: spacing.s, backgroundColor: '#ffffff', zIndex: 11, borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { padding: spacing.xs, marginRight: spacing.s },
  headerTitle: { ...typography.h5, fontWeight: '800', color: colors.textPrimary },
  content: { padding: spacing.l, paddingBottom: 100 },
  emptyState: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl, marginTop: spacing.xl },
  emptyText: { ...typography.body, color: colors.textSecondary, marginTop: spacing.m },
  card: { backgroundColor: '#fff', borderRadius: borderRadii.l, padding: spacing.m, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, marginBottom: spacing.m },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: spacing.m },
  userInfo: { flex: 1, marginRight: spacing.m },
  userName: { ...typography.h6, fontWeight: '700', color: colors.textPrimary },
  userEmail: { ...typography.caption, color: colors.textSecondary },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  badgeStudent: { backgroundColor: '#e3f2fd' },
  badgeTeacher: { backgroundColor: '#f3e5f5' },
  badgeText: { fontSize: 11, fontWeight: '700', color: colors.primaryDark },
  dataContainer: { backgroundColor: '#f8fafc', padding: spacing.m, borderRadius: borderRadii.m, marginBottom: spacing.m },
  dataTitle: { fontSize: 13, fontWeight: '700', color: colors.textSecondary, marginBottom: 8 },
  dataRow: { flexDirection: 'row', marginBottom: 4 },
  dataKey: { fontSize: 13, fontWeight: '600', color: colors.textPrimary, width: 100 },
  dataValue: { fontSize: 13, color: colors.textSecondary, flex: 1 },
  actionRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  rejectBtn: { borderColor: colors.error || '#ef4444', backgroundColor: 'transparent' },
  approveBtn: { borderColor: colors.success || '#22c55e', backgroundColor: colors.success || '#22c55e' },
  actionBtnText: { fontWeight: '700', fontSize: 14, marginLeft: 4 }
});
