import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, typography, borderRadii } from '../../theme';
import QuestionRenderer from '../../components/QuestionRenderer';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function PendingReviewsScreen() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [questions, setQuestions] = useState<any[]>([]);

  useEffect(() => {
    // Screens outside (tabs) aren't hidden from direct navigation by the tab bar
    // config alone (especially on the web build) — guard this moderation screen
    // explicitly since the underlying API only grants Platform Admins access anyway.
    if (!authLoading && user?.globalRole !== 'Platform Admin') {
      router.replace('/(tabs)');
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (user?.globalRole === 'Platform Admin') {
      fetchPending();
    }
  }, [user]);

  const fetchPending = async () => {
    try {
      const res = await api.get('/upsc/questions/review?status=pending_review');
      setQuestions(res.data.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleStatusUpdate = async (id: string, status: string) => {
    try {
      await api.put(`/upsc/questions/${id}/status`, { status });
      Alert.alert('Success', `Question marked as ${status}`);
      fetchPending();
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Failed to update status');
    }
  };

  if (authLoading || user?.globalRole !== 'Platform Admin') {
    return null;
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Pending Reviews</Text>
      </View>

      <FlatList
        data={questions}
        contentContainerStyle={styles.list}
        keyExtractor={(item, idx) => item._id || idx.toString()}
        renderItem={({ item }) => (
          <View style={styles.qCard}>
            <View style={styles.qHeader}>
              <Text style={styles.qScore}>Confidence: {item.confidenceScore}</Text>
            </View>
            <View style={{ marginBottom: 12 }}><QuestionRenderer content={item.questionText} /></View>
            
            <View style={styles.options}>
              {['A', 'B', 'C', 'D'].map(opt => item.options?.[opt] ? (
                <View key={opt} style={{ flexDirection: 'row', marginBottom: 4 }}>
                  <Text style={{ marginRight: 4, fontWeight: 'bold' }}>{opt}) </Text>
                  <View style={{ flex: 1 }}><QuestionRenderer content={item.options[opt]} /></View>
                </View>
              ) : null)}
            </View>

            <View style={styles.actions}>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#ef5350' }]} onPress={() => handleStatusUpdate(item._id, 'rejected')}>
                <Text style={styles.btnText}>Reject</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#42a5f5' }]} onPress={() => Alert.alert('Edit', 'Opening Editor...')}>
                <Text style={styles.btnText}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#66bb6a' }]} onPress={() => handleStatusUpdate(item._id, 'approved')}>
                <Text style={styles.btnText}>Approve</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.emptyText}>No pending questions.</Text>}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 20, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { marginRight: 16 },
  headerTitle: { ...typography.h3, fontWeight: '800', color: colors.textPrimary },
  list: { padding: 20 },
  qCard: { backgroundColor: '#fff', padding: 16, borderRadius: borderRadii.m, marginBottom: 16 },
  qHeader: { marginBottom: 8 },
  qScore: { fontSize: 12, fontWeight: '700', color: colors.primary },
  qText: { fontSize: 16, fontWeight: '600', marginBottom: 12 },
  options: { marginBottom: 16 },
  actions: { flexDirection: 'row', justifyContent: 'space-between' },
  actionBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 4, flex: 1, marginHorizontal: 4, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700' },
  emptyText: { textAlign: 'center', color: colors.textSecondary, marginTop: 40 }
});
