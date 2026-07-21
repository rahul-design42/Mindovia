// @ts-nocheck
import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, FlatList, ActivityIndicator, Alert, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, typography, borderRadii } from '../../theme';
import api from '../../services/api';

export default function DiscoverPeopleScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  
  // Modal State for Message Requests
  const [requestModalVisible, setRequestModalVisible] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [requestMessage, setRequestMessage] = useState('');
  const [sendingRequest, setSendingRequest] = useState(false);

  const searchUsers = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setHasSearched(true);
    try {
      const res = await api.get(`/users/search?q=${encodeURIComponent(query.trim())}`);
      setResults(res.data?.data || []);
    } catch (e) {
      console.error(e);
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleMessage = async (userId: string, userName: string, avatar: string) => {
    try {
      const res = await api.post('/chats', { partnerId: userId });
      const chatId = res.data.data._id || res.data.data.id;
      router.push({ pathname: `/chat/${chatId}`, params: { name: userName, avatar } });
    } catch (e: any) {
      if (e.response?.data?.message === 'requires_request') {
        setSelectedUser({ id: userId, name: userName });
        setRequestModalVisible(true);
      } else if (e.response?.data?.message === 'blocked_by_user') {
        Alert.alert('Error', 'Unable to send the message.');
      } else {
        Alert.alert('Error', e.response?.data?.message || 'Failed to start conversation.');
      }
    }
  };

  const handleSendRequest = async () => {
    if (!requestMessage.trim()) return Alert.alert('Error', 'Please write a message to send a request.');
    setSendingRequest(true);
    try {
      await api.post('/chats/requests', { receiverId: selectedUser.id, message: requestMessage.trim() });
      setRequestModalVisible(false);
      setRequestMessage('');
      Alert.alert('Success', 'Request is sent successfully.');
    } catch (e: any) {
      if (e.response?.data?.message === 'blocked_by_user') {
        Alert.alert('Error', 'Unable to send the message.');
      } else {
        Alert.alert('Error', e.response?.data?.message || 'Failed to send request.');
      }
    } finally {
      setSendingRequest(false);
    }
  };

  const renderItem = ({ item }: { item: any }) => (
    <View style={styles.userCard}>
      <View style={styles.avatar}>
        {item.avatar ? (
          <Text style={styles.avatarText}>{item.name.charAt(0)}</Text>
        ) : (
          <Text style={styles.avatarText}>{item.name.charAt(0)}</Text>
        )}
      </View>
      <View style={styles.userInfo}>
        <Text style={styles.userName}>{item.name}</Text>
        <Text style={styles.userUniqueId}>@{item.username}</Text>
        {item.targetExamination && (
          <Text style={styles.userTarget}>Targeting: {item.targetExamination}</Text>
        )}
      </View>
      <TouchableOpacity style={styles.messageBtn} onPress={() => handleMessage(item._id, item.name, item.avatar)}>
        <MaterialCommunityIcons name="message-text-outline" size={20} color={colors.primary} />
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Discover People</Text>
      </View>

      <View style={styles.searchSection}>
        <View style={styles.searchBar}>
          <MaterialCommunityIcons name="magnify" size={24} color={colors.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by Name or Unique ID"
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={searchUsers}
            autoCapitalize="none"
            returnKeyType="search"
          />
        </View>
        <Text style={styles.helperText}>Search globally by exact Unique ID or Name.</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : results.length > 0 ? (
        <FlatList
          data={results}
          keyExtractor={item => item._id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
        />
      ) : hasSearched ? (
        <View style={styles.center}>
          <MaterialCommunityIcons name="account-search-outline" size={64} color={colors.border} />
          <Text style={styles.emptyText}>No users found with this Unique ID.</Text>
        </View>
      ) : (
        <View style={styles.center}>
          <MaterialCommunityIcons name="compass-outline" size={64} color={colors.border} />
          <Text style={styles.emptyText}>Search to discover new people.</Text>
        </View>
      )}

      {/* Message Request Modal */}
      <Modal visible={requestModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Message Request</Text>
            <Text style={styles.modalSubtitle}>
              {selectedUser?.name} only receives messages from their contacts. Send a message request to connect.
            </Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g., Hello, I found your UPSC notes."
              value={requestMessage}
              onChangeText={setRequestMessage}
              multiline
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalBtnCancel} onPress={() => setRequestModalVisible(false)} disabled={sendingRequest}>
                <Text style={styles.modalBtnCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalBtnSend} onPress={handleSendRequest} disabled={sendingRequest}>
                {sendingRequest ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.modalBtnSendText}>Send Request</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { marginRight: 16 },
  headerTitle: { ...typography.h3, color: colors.textPrimary },
  searchSection: { padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border },
  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f0f0f0', borderRadius: borderRadii.m, paddingHorizontal: 12, height: 48 },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 16, color: colors.textPrimary },
  helperText: { fontSize: 12, color: colors.textSecondary, marginTop: 8 },
  listContainer: { padding: 16 },
  userCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 16, borderRadius: borderRadii.m, marginBottom: 12, elevation: 1 },
  avatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  avatarText: { color: '#fff', fontSize: 20, fontWeight: '700' },
  userInfo: { flex: 1 },
  userName: { fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginBottom: 4 },
  userUniqueId: { fontSize: 12, color: colors.textSecondary, fontWeight: '500' },
  userTarget: { fontSize: 12, color: colors.textSecondary, marginTop: 2, fontStyle: 'italic' },
  messageBtn: { padding: 12, backgroundColor: '#e3f2fd', borderRadius: 25 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  emptyText: { marginTop: 16, fontSize: 16, color: colors.textSecondary, textAlign: 'center', fontWeight: '500' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { backgroundColor: '#fff', padding: 24, borderRadius: borderRadii.l, width: '100%' },
  modalTitle: { ...typography.h3, color: colors.textPrimary, marginBottom: 8 },
  modalSubtitle: { fontSize: 14, color: colors.textSecondary, marginBottom: 16 },
  modalInput: { borderWidth: 1, borderColor: colors.border, borderRadius: borderRadii.m, padding: 12, height: 100, textAlignVertical: 'top', marginBottom: 20 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end' },
  modalBtnCancel: { padding: 12, marginRight: 12 },
  modalBtnCancelText: { color: colors.textSecondary, fontWeight: '600' },
  modalBtnSend: { padding: 12, backgroundColor: colors.primary, borderRadius: borderRadii.m, minWidth: 100, alignItems: 'center' },
  modalBtnSendText: { color: '#fff', fontWeight: '600' }
});
