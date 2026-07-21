// @ts-nocheck
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Modal, Alert, FlatList, Image } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii } from '../../theme';
import { Card } from '../../components/common/Card';
import { useRouter, useFocusEffect } from 'expo-router';
import api, { API_URL } from '../../services/api';
import { io, Socket } from 'socket.io-client';
import * as SecureStore from 'expo-secure-store';

export default function CommunityScreen() {
  const [activeTab, setActiveTab] = useState('Messages');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  
  // Real backend state
  const [chats, setChats] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [requestsCount, setRequestsCount] = useState(0);

  // Action Modal State
  const [actionModalVisible, setActionModalVisible] = useState(false);
  const [globalMenuVisible, setGlobalMenuVisible] = useState(false);
  const [selectedChat, setSelectedChat] = useState<any>(null);

  // Group Action Modal State
  const [groupActionModalVisible, setGroupActionModalVisible] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<any>(null);

  const socketRef = useRef<Socket | null>(null);

  const fetchCommunityData = async (showLoading = true) => {
    try {
      if (showLoading && chats.length === 0) setLoading(true);
      const chatRes = await api.get('/chats');
      if (chatRes.data?.data) setChats(chatRes.data.data);
      
      const groupRes = await api.get('/groups');
      if (groupRes.data?.data) setGroups(groupRes.data.data);

      const reqRes = await api.get('/chats/requests');
      if (reqRes.data?.data) setRequestsCount(reqRes.data.data.length);
    } catch (error) {
      console.error('Error fetching community data', error);
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    let socket: Socket | null = null;
    const setupSocket = async () => {
      const token = await SecureStore.getItemAsync('token');
      const socketUrl = API_URL.replace('/api', '');
      socket = io(socketUrl, { auth: { token }, transports: ['websocket'] });
      socketRef.current = socket;

      const refresh = () => fetchCommunityData(false);

      socket.on('message_received', refresh);
      socket.on('message_deleted', refresh);
      socket.on('chat_created', refresh);
      socket.on('group_event', refresh);
      socket.on('group_settings_updated', refresh);
      socket.on('user_online', refresh);
      socket.on('user_offline', refresh);
    };
    setupSocket();

    return () => {
      if (socket) socket.disconnect();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchCommunityData(true);
    }, [])
  );

  const handleSearchUser = (query: string) => {
    setSearchQuery(query);
  };

  const filteredChats = chats.filter(chat => 
    chat.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (chat.lastMessage && chat.lastMessage.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleLongPressChat = (chat: any) => {
    setSelectedChat(chat);
    setActionModalVisible(true);
  };

  const handleArchiveChat = async () => {
    try {
      await api.post(`/chats/${selectedChat.id}/archive`);
      setChats(prev => prev.filter(c => c.id !== selectedChat.id));
    } catch (e) {
      console.error(e);
    }
    setActionModalVisible(false);
  };

  const handleDeleteChat = () => {
    Alert.alert(
      'Delete this conversation?',
      'This will remove the conversation from your chat list.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/chats/${selectedChat.id}`);
              setChats(prev => prev.filter(c => c.id !== selectedChat.id));
            } catch (e) {
              console.error(e);
            }
            setActionModalVisible(false);
          }
        }
      ]
    );
  };

  const handleMuteChat = () => {
    Alert.alert(
      'Mute Notifications',
      'Choose duration',
      [
        { text: '8 Hours', onPress: () => applyMute('8h') },
        { text: '1 Week', onPress: () => applyMute('1w') },
        { text: 'Forever', onPress: () => applyMute('forever') },
        { text: 'Cancel', style: 'cancel' }
      ]
    );
  };

  const applyMute = async (duration: string) => {
    try {
      await api.post(`/chats/${selectedChat.id}/mute`, { duration });
      Alert.alert('Success', 'Notifications muted');
    } catch (e) {
      console.error(e);
    }
    setActionModalVisible(false);
  };

  const handleBlockUser = () => {
    Alert.alert(
      'Block this user?',
      'You will no longer receive messages from them.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Block', 
          style: 'destructive',
          onPress: async () => {
            try {
              await api.post(`/chats/block/${selectedChat.partnerId}`);
              setChats(prev => prev.filter(c => c.id !== selectedChat.id));
            } catch (e) {
              console.error(e);
            }
            setActionModalVisible(false);
          }
        }
      ]
    );
  };

  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [reportReason, setReportReason] = useState('Spam');
  const [reportDesc, setReportDesc] = useState('');

  const submitReport = async () => {
    try {
      await api.post(`/chats/report`, {
        reportedUserId: selectedChat.partnerId,
        conversationId: selectedChat.id,
        reason: reportReason,
        description: reportDesc
      });
      Alert.alert('Reported', 'User has been reported to the admins.');
    } catch (e) {
      console.error(e);
    }
    setReportModalVisible(false);
    setActionModalVisible(false);
  };

  const handleLongPressGroup = (group: any) => {
    setSelectedGroup(group);
    setGroupActionModalVisible(true);
  };

  const handleMuteGroup = () => {
    Alert.alert(
      'Mute Group',
      'Choose duration',
      [
        { text: '8 Hours', onPress: () => applyGroupMute('8h') },
        { text: '1 Week', onPress: () => applyGroupMute('1w') },
        { text: 'Forever', onPress: () => applyGroupMute('forever') },
        { text: 'Cancel', style: 'cancel' }
      ]
    );
  };

  const applyGroupMute = async (duration: string) => {
    try {
      await api.post(`/groups/${selectedGroup.id}/mute`, { duration });
      Alert.alert('Success', 'Group muted');
    } catch (e) {
      console.error(e);
    }
    setGroupActionModalVisible(false);
  };

  const handleArchiveGroup = async () => {
    try {
      await api.post(`/groups/${selectedGroup.id}/archive`);
      setGroups(prev => prev.filter(g => g.id !== selectedGroup.id));
    } catch (e) {
      console.error(e);
    }
    setGroupActionModalVisible(false);
  };

  const handlePinGroup = async () => {
    try {
      await api.post(`/groups/${selectedGroup.id}/pin`);
      Alert.alert('Success', 'Group pinned status updated');
    } catch (e) {
      console.error(e);
    }
    setGroupActionModalVisible(false);
  };

  const handleLeaveGroup = () => {
    Alert.alert(
      'Leave Group',
      'Are you sure you want to leave this group?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Leave', 
          style: 'destructive',
          onPress: async () => {
            try {
              await api.post(`/groups/${selectedGroup.id}/leave`);
              setGroups(prev => prev.filter(g => g.id !== selectedGroup.id));
            } catch (e: any) {
              Alert.alert('Error', e.response?.data?.message || 'Could not leave group');
            }
            setGroupActionModalVisible(false);
          }
        }
      ]
    );
  };

  const handleDeleteGroup = () => {
    Alert.alert(
      'Delete Group',
      'This will permanently delete the group for everyone. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/groups/${selectedGroup.id}`);
              setGroups(prev => prev.filter(g => g.id !== selectedGroup.id));
            } catch (e: any) {
              Alert.alert('Error', e.response?.data?.message || 'Only the owner can delete the group');
            }
            setGroupActionModalVisible(false);
          }
        }
      ]
    );
  };

  const handleReportGroup = () => {
    Alert.alert(
      'Report Group',
      'Are you sure you want to report this group for inappropriate content?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Report', 
          style: 'destructive',
          onPress: async () => {
            try {
              await api.post('/groups/report', { groupId: selectedGroup.id, reason: 'Inappropriate Content' });
              Alert.alert('Reported', 'Group reported successfully.');
            } catch (e) {
              console.error(e);
            }
            setGroupActionModalVisible(false);
          }
        }
      ]
    );
  };

  const renderMessages = () => (
    <View style={styles.tabContent}>
      <View style={styles.searchContainer}>
        <MaterialCommunityIcons name="magnify" size={20} color={colors.textSecondary} />
        <TextInput 
          placeholder="Search conversations..." 
          style={styles.searchInput} 
          value={searchQuery}
          onChangeText={handleSearchUser}
          autoCapitalize="none"
        />
      </View>



      {filteredChats.length > 0 ? (
        filteredChats.map(chat => (
          <TouchableOpacity 
            key={chat.id} 
            style={styles.chatRow} 
            onPress={() => router.push({ 
              pathname: `/chat/${chat.id}`, 
              params: { name: chat.name, isOnline: chat.isOnline ? 'true' : 'false', lastSeen: chat.lastSeen, avatar: chat.avatar } 
            })}
            onLongPress={() => handleLongPressChat(chat)}
            delayLongPress={300}
            activeOpacity={0.7}
          >
            <View style={styles.chatAvatarContainer}>
              <View style={styles.chatAvatar}>
                <Text style={styles.avatarText}>{chat.name.charAt(0)}</Text>
              </View>
              {chat.isOnline && <View style={styles.onlineStatus} />}
            </View>
            <View style={styles.chatInfo}>
              <View style={styles.chatHeaderRow}>
                <Text style={styles.chatName}>{chat.name}</Text>
                <Text style={styles.chatTime}>{chat.time}</Text>
              </View>
              <View style={styles.chatHeaderRow}>
                <Text style={styles.chatMessage} numberOfLines={1} ellipsizeMode="tail">{chat.lastMessage}</Text>
                {chat.unreadCount > 0 && (
                  <View style={styles.unreadBadge}>
                    <Text style={styles.unreadText}>{chat.unreadCount}</Text>
                  </View>
                )}
              </View>
            </View>
          </TouchableOpacity>
        ))
      ) : (
        <View style={styles.emptyStateContainer}>
          <MaterialCommunityIcons name="message-text-outline" size={48} color={colors.border} />
          <Text style={styles.emptyStateText}>No messages yet.</Text>
          <Text style={styles.emptyStateSubtext}>No conversations found.</Text>
        </View>
      )}
    </View>
  );

  const renderGroups = () => (
    <View style={styles.tabContent}>
      <View style={styles.groupActions}>
        <TouchableOpacity style={styles.createGroupBtn} onPress={() => router.push('/create-group')}>
          <MaterialCommunityIcons name="plus" size={20} color="#ffffff" />
          <Text style={styles.createGroupText}>Create Group</Text>
        </TouchableOpacity>
        <View style={styles.searchContainer}>
          <MaterialCommunityIcons name="magnify" size={20} color={colors.textSecondary} />
          <TextInput placeholder="Search groups..." style={styles.searchInput} />
        </View>
      </View>

      <Text style={styles.sectionTitle}>Your Groups</Text>
      {groups.length > 0 ? (
        groups.map(group => (
          <TouchableOpacity 
            key={group.id} 
            style={styles.chatRow} 
            onPress={() => router.push(`/chat/${group.id}?type=group&name=${encodeURIComponent(group.name)}&avatar=${encodeURIComponent(group.avatar || '')}`)}
            onLongPress={() => handleLongPressGroup(group)}
            delayLongPress={300}
            activeOpacity={0.7}
          >
            <View style={styles.chatAvatarContainer}>
              {group.avatar ? (
                <Image source={{ uri: group.avatar }} style={styles.chatAvatar} />
              ) : (
                <View style={[styles.chatAvatar, { backgroundColor: '#1565c0' }]}>
                  <Text style={styles.avatarText}>{group.name.charAt(0)}</Text>
                </View>
              )}
            </View>
            <View style={styles.chatInfo}>
              <View style={styles.chatHeaderRow}>
                <Text style={styles.chatName}>{group.name}</Text>
                <Text style={styles.chatTime}>{group.time}</Text>
              </View>
              <View style={styles.chatHeaderRow}>
                <Text style={styles.chatMessage} numberOfLines={1} ellipsizeMode="tail">{group.lastMessage}</Text>
                {group.unreadCount > 0 && (
                  <View style={styles.unreadBadge}>
                    <Text style={styles.unreadText}>{group.unreadCount}</Text>
                  </View>
                )}
              </View>
            </View>
          </TouchableOpacity>
        ))
      ) : (
        <View style={styles.emptyStateContainer}>
          <MaterialCommunityIcons name="account-group-outline" size={64} color={colors.border} />
          <Text style={styles.emptyStateText}>You haven't joined any groups yet.</Text>
          <TouchableOpacity style={[styles.createGroupBtn, { marginTop: 20, paddingHorizontal: 24, height: 50, alignSelf: 'center' }]} onPress={() => router.push('/create-group')}>
            <MaterialCommunityIcons name="plus" size={24} color="#ffffff" />
            <Text style={[styles.createGroupText, { fontSize: 16 }]}>Create Group</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View>
            <Text style={styles.headerTitle}>{activeTab === 'Messages' ? 'Messages' : 'Groups'}</Text>
            <Text style={styles.headerSubtitle}>
              {activeTab === 'Messages' ? `${chats.length} conversations` : `${groups.length} groups`}
            </Text>
          </View>
          <TouchableOpacity style={styles.headerMenuBtn} onPress={() => setGlobalMenuVisible(true)}>
            <View style={{ position: 'relative' }}>
              <MaterialCommunityIcons name="dots-vertical" size={24} color={colors.primaryDark} />
              {requestsCount > 0 && activeTab === 'Messages' && (
                <View style={styles.menuBadge} />
              )}
            </View>
          </TouchableOpacity>
        </View>
        
        <View style={styles.mainTabs}>
          <TouchableOpacity 
            style={[styles.mainTab, activeTab === 'Messages' && styles.mainTabActive]}
            onPress={() => setActiveTab('Messages')}
          >
            <Text style={[styles.mainTabText, activeTab === 'Messages' && styles.mainTabTextActive]}>Messages</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.mainTab, activeTab === 'Groups' && styles.mainTabActive]}
            onPress={() => setActiveTab('Groups')}
          >
            <Text style={[styles.mainTabText, activeTab === 'Groups' && styles.mainTabTextActive]}>Groups</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} bounces={false}>
        {activeTab === 'Messages' && renderMessages()}
        {activeTab === 'Groups' && renderGroups()}
      </ScrollView>

      {/* Chat Actions Modal */}
      <Modal
        visible={actionModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setActionModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{selectedChat?.name}</Text>
            </View>
            

            
            <TouchableOpacity style={styles.modalActionBtn} onPress={handleMuteChat}>
              <MaterialCommunityIcons name="bell-off-outline" size={24} color={colors.textPrimary} />
              <Text style={styles.modalActionText}>Mute Notifications</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.modalActionBtn} onPress={handleArchiveChat}>
              <MaterialCommunityIcons name="archive-outline" size={24} color={colors.textPrimary} />
              <Text style={styles.modalActionText}>Archive Chat</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.modalActionBtn} onPress={handleDeleteChat}>
              <MaterialCommunityIcons name="delete-outline" size={24} color="#d32f2f" />
              <Text style={[styles.modalActionText, { color: '#d32f2f' }]}>Delete Chat</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.modalActionBtn} onPress={handleBlockUser}>
              <MaterialCommunityIcons name="block-helper" size={24} color="#d32f2f" />
              <Text style={[styles.modalActionText, { color: '#d32f2f' }]}>Block User</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.modalActionBtn} onPress={() => setReportModalVisible(true)}>
              <MaterialCommunityIcons name="flag-outline" size={24} color="#d32f2f" />
              <Text style={[styles.modalActionText, { color: '#d32f2f' }]}>Report User</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.modalActionBtn, { justifyContent: 'center', marginTop: 12, borderTopWidth: 1, borderTopColor: colors.border }]} onPress={() => setActionModalVisible(false)}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Group Actions Modal */}
      <Modal
        visible={groupActionModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setGroupActionModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{selectedGroup?.name}</Text>
            </View>
            


            <TouchableOpacity style={styles.modalActionBtn} onPress={handlePinGroup}>
              <MaterialCommunityIcons name="pin-outline" size={24} color={colors.textPrimary} />
              <Text style={styles.modalActionText}>Pin Group</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.modalActionBtn} onPress={handleMuteGroup}>
              <MaterialCommunityIcons name="bell-off-outline" size={24} color={colors.textPrimary} />
              <Text style={styles.modalActionText}>Mute Notifications</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.modalActionBtn} onPress={handleArchiveGroup}>
              <MaterialCommunityIcons name="archive-outline" size={24} color={colors.textPrimary} />
              <Text style={styles.modalActionText}>Archive Group</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.modalActionBtn} onPress={handleLeaveGroup}>
              <MaterialCommunityIcons name="exit-to-app" size={24} color="#d32f2f" />
              <Text style={[styles.modalActionText, { color: '#d32f2f' }]}>Leave Group</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.modalActionBtn} onPress={handleDeleteGroup}>
              <MaterialCommunityIcons name="delete-outline" size={24} color="#d32f2f" />
              <Text style={[styles.modalActionText, { color: '#d32f2f' }]}>Delete Group (Owner)</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.modalActionBtn} onPress={handleReportGroup}>
              <MaterialCommunityIcons name="flag-outline" size={24} color="#d32f2f" />
              <Text style={[styles.modalActionText, { color: '#d32f2f' }]}>Report Group</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.modalActionBtn, { justifyContent: 'center', marginTop: 12, borderTopWidth: 1, borderTopColor: colors.border }]} onPress={() => setGroupActionModalVisible(false)}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Global Menu Modal */}
      <Modal
        visible={globalMenuVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setGlobalMenuVisible(false)}
      >
        <TouchableOpacity style={styles.globalMenuOverlay} activeOpacity={1} onPress={() => setGlobalMenuVisible(false)}>
          <View style={styles.globalMenuContainer}>
            {(activeTab === 'Messages' ? [
              { icon: 'message-alert-outline', text: requestsCount > 0 ? `Message Requests (${requestsCount})` : 'Message Requests', route: '/community/requests' },
              { icon: 'account-search', text: 'Discover People', route: '/community/discover' },
              { icon: 'account-cancel-outline', text: 'Blocked Users', route: '/community/blocked' },
              { icon: 'archive-outline', text: 'Archived Chats', route: '/community/archived' },
              { icon: 'bell-off-outline', text: 'Muted Chats', route: '/community/muted' },
              { icon: 'shield-account-outline', text: 'Privacy Settings', route: '/community/privacy' }
            ] : [
              { icon: 'account-search-outline', text: 'Discover Groups', route: '/groups/discover' },
              { icon: 'archive-outline', text: 'Archived Groups', route: '/groups/archived' },
              { icon: 'bell-off-outline', text: 'Muted Groups', route: '/groups/muted' },
              { icon: 'shield-account-outline', text: 'Group Privacy Settings', route: '/groups/privacy' },
              { icon: 'help-circle-outline', text: 'Help & Support', route: '/community/help' }
            ]).map((item, index) => (
              <TouchableOpacity 
                key={index} 
                style={styles.globalMenuItem} 
                onPress={() => {
                  setGlobalMenuVisible(false);
                  router.push(item.route as any);
                }}
              >
                <MaterialCommunityIcons name={item.icon as any} size={20} color={colors.textPrimary} />
                <Text style={styles.globalMenuItemText}>{item.text}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Report Modal */}
      <Modal visible={reportModalVisible} transparent={true} animationType="slide" onRequestClose={() => setReportModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Report User</Text>
            </View>
            <Text style={{ fontSize: 14, fontWeight: '700', marginBottom: 8 }}>Reason</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
              {['Spam', 'Harassment', 'Fake Account', 'Inappropriate Content', 'Scam', 'Other'].map(r => (
                <TouchableOpacity key={r} onPress={() => setReportReason(r)} style={{ padding: 8, borderWidth: 1, borderColor: reportReason === r ? colors.primary : colors.border, borderRadius: 8, backgroundColor: reportReason === r ? '#e3f2fd' : '#fff' }}>
                  <Text style={{ color: reportReason === r ? colors.primary : colors.textPrimary, fontSize: 13 }}>{r}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={{ fontSize: 14, fontWeight: '700', marginBottom: 8 }}>Description (Optional)</Text>
            <TextInput style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 12, height: 80, textAlignVertical: 'top', marginBottom: 20 }} placeholder="Additional details..." value={reportDesc} onChangeText={setReportDesc} multiline />
            <TouchableOpacity style={{ backgroundColor: '#d32f2f', padding: 16, borderRadius: 12, alignItems: 'center' }} onPress={submitReport}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>Submit Report</Text>
            </TouchableOpacity>
            <TouchableOpacity style={{ marginTop: 12, alignItems: 'center', padding: 12 }} onPress={() => setReportModalVisible(false)}>
              <Text style={{ color: colors.textSecondary, fontWeight: '700' }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { paddingTop: 45, backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: colors.border },
  headerTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 12 },
  headerTitle: { ...typography.h3, color: colors.primaryDark, fontWeight: '800' },
  headerSubtitle: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  headerMenuBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'flex-end' },
  mainTabs: { flexDirection: 'row', paddingHorizontal: 20 },
  mainTab: { paddingVertical: 12, paddingHorizontal: 16, marginRight: 8, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  mainTabActive: { borderBottomColor: colors.primary },
  mainTabText: { fontSize: 14, fontWeight: '600', color: colors.textSecondary },
  mainTabTextActive: { color: colors.primary },
  scrollContent: { paddingBottom: 100 },
  tabContent: { padding: 20 },
  searchContainer: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffffff', borderRadius: borderRadii.m, paddingHorizontal: 12, height: 48, borderWidth: 1, borderColor: colors.border, marginBottom: 16 },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 14 },
  chatRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffffff', padding: 16, borderRadius: borderRadii.m, marginBottom: 8 },
  chatAvatarContainer: { position: 'relative', marginRight: 16 },
  chatAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center' },
  onlineStatus: { position: 'absolute', bottom: 0, right: 0, width: 14, height: 14, borderRadius: 7, backgroundColor: '#4caf50', borderWidth: 2, borderColor: '#ffffff' },
  chatInfo: { flex: 1 },
  chatHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chatName: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginBottom: 4 },
  chatTime: { fontSize: 11, color: colors.textSecondary },
  chatMessage: { fontSize: 13, color: colors.textSecondary, flex: 1, marginRight: 16 },
  unreadBadge: { backgroundColor: '#d32f2f', paddingHorizontal: 6, height: 20, minWidth: 20, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  unreadText: { color: '#ffffff', fontSize: 10, fontWeight: '800' },
  avatarText: { color: '#ffffff', fontWeight: '700', fontSize: 16 },
  groupActions: { flexDirection: 'row', marginBottom: 20 },
  createGroupBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, paddingHorizontal: 16, borderRadius: borderRadii.m, marginRight: 12, height: 48 },
  createGroupText: { color: '#ffffff', fontWeight: '700', fontSize: 13, marginLeft: 4 },
  sectionTitle: { ...typography.h4, fontWeight: '800', color: colors.primaryDark, marginBottom: 12, marginTop: 8 },
  groupCard: { flexDirection: 'row', alignItems: 'center', padding: 16, marginBottom: 12 },
  groupIcon: { width: 48, height: 48, borderRadius: borderRadii.s, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  groupInfo: { flex: 1 },
  groupName: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginBottom: 4 },
  groupMeta: { fontSize: 12, color: colors.textSecondary },
  joinBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: colors.primary },
  joinBtnText: { fontSize: 12, fontWeight: '700', color: colors.primary },
  emptyStateContainer: { alignItems: 'center', justifyContent: 'center', padding: 40, marginTop: 20 },
  emptyStateText: { fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginTop: 16, marginBottom: 8 },
  emptyStateSubtext: { fontSize: 13, color: colors.textSecondary, textAlign: 'center', lineHeight: 20 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContainer: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 40 },
  modalHeader: { marginBottom: 20, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 12 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: colors.textPrimary, textAlign: 'center' },
  modalActionBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  modalActionText: { fontSize: 16, fontWeight: '500', marginLeft: 16, color: colors.textPrimary },
  modalCancelText: { fontSize: 16, fontWeight: '700', color: colors.primary, textAlign: 'center', marginTop: 12 },
  globalMenuOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.2)' },
  globalMenuContainer: { position: 'absolute', top: 90, right: 10, backgroundColor: '#fff', borderRadius: 12, paddingVertical: 8, elevation: 5, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4, width: 220 },
  globalMenuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16 },
  globalMenuItemText: { fontSize: 15, fontWeight: '500', color: colors.textPrimary, marginLeft: 12 },
  menuBadge: { position: 'absolute', top: -2, right: -2, width: 10, height: 10, borderRadius: 5, backgroundColor: '#ef4444', borderWidth: 1, borderColor: '#fff' }
});
