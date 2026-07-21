// @ts-nocheck
import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { colors, typography, borderRadii } from '../../theme';
import api from '../../services/api';

export default function MessageRequestsScreen() {
  const router = useRouter();
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRequests = async () => {
    try {
      const res = await api.get('/chats/requests');
      setRequests(res.data.data);
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Failed to load requests');
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchRequests();
    }, [])
  );

  const handleAction = async (id: string, action: 'accept' | 'reject' | 'block') => {
    try {
      const res = await api.post(`/chats/requests/${id}/respond`, { action });
      if (action === 'accept') {
        const chat = res.data.data;
        router.push({ pathname: `/chat/${chat._id || chat.id}`, params: { name: 'Chat', avatar: '' } });
      } else {
        // Remove from list
        setRequests(prev => prev.filter(r => r.id !== id));
      }
    } catch (e: any) {
      console.error(e);
      Alert.alert('Error', e.response?.data?.message || `Failed to ${action} request`);
    }
  };

  const renderItem = ({ item }: { item: any }) => (
    <View style={styles.requestCard}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          {item.avatar ? (
            <Text style={styles.avatarText}>{item.name.charAt(0)}</Text>
          ) : (
            <Text style={styles.avatarText}>{item.name.charAt(0)}</Text>
          )}
        </View>
        <View style={styles.userInfo}>
          <Text style={styles.userName}>{item.name}</Text>
          <Text style={styles.timeText}>{new Date(item.time).toLocaleDateString()}</Text>
        </View>
      </View>
      <View style={styles.messageContainer}>
        <Text style={styles.messageText}>"{item.firstMessage}"</Text>
      </View>
      <View style={styles.actions}>
        <TouchableOpacity style={[styles.btn, styles.btnBlock]} onPress={() => handleAction(item.id, 'block')}>
          <MaterialCommunityIcons name="block-helper" size={16} color="#ef4444" />
          <Text style={styles.btnBlockText}>Block</Text>
        </TouchableOpacity>
        <View style={{flexDirection: 'row'}}>
          <TouchableOpacity style={[styles.btn, styles.btnReject]} onPress={() => handleAction(item.id, 'reject')}>
            <MaterialCommunityIcons name="close" size={16} color={colors.textSecondary} />
            <Text style={styles.btnRejectText}>Reject</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.btn, styles.btnAccept]} onPress={() => handleAction(item.id, 'accept')}>
            <MaterialCommunityIcons name="check" size={16} color="#fff" />
            <Text style={styles.btnAcceptText}>Accept</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topHeader}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Message Requests</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : requests.length > 0 ? (
        <FlatList
          data={requests}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
        />
      ) : (
        <View style={styles.center}>
          <MaterialCommunityIcons name="message-alert-outline" size={64} color={colors.border} />
          <Text style={styles.emptyText}>You have no pending message requests.</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  topHeader: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { marginRight: 16 },
  headerTitle: { ...typography.h3, color: colors.textPrimary },
  listContainer: { padding: 16 },
  requestCard: { backgroundColor: '#fff', borderRadius: borderRadii.l, padding: 16, marginBottom: 16, elevation: 1 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  userInfo: { flex: 1 },
  userName: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  timeText: { fontSize: 12, color: colors.textSecondary },
  messageContainer: { backgroundColor: '#f8fafc', padding: 12, borderRadius: borderRadii.m, marginBottom: 16 },
  messageText: { fontSize: 14, color: colors.textPrimary, fontStyle: 'italic', lineHeight: 20 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  btn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 20 },
  btnBlock: { backgroundColor: '#fee2e2' },
  btnBlockText: { color: '#ef4444', fontWeight: '600', marginLeft: 4, fontSize: 13 },
  btnReject: { backgroundColor: '#f1f5f9', marginRight: 8 },
  btnRejectText: { color: colors.textSecondary, fontWeight: '600', marginLeft: 4, fontSize: 13 },
  btnAccept: { backgroundColor: colors.primary },
  btnAcceptText: { color: '#fff', fontWeight: '600', marginLeft: 4, fontSize: 13 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  emptyText: { marginTop: 16, fontSize: 16, color: colors.textSecondary, textAlign: 'center', fontWeight: '500' }
});
