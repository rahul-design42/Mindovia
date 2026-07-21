import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Modal, TextInput, Image, Switch } from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii } from '../../../theme';
import api from '../../../services/api';

export default function GroupInfoScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [group, setGroup] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  
  // Modals state
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [requestsModalVisible, setRequestsModalVisible] = useState(false);
  const [memberOptionsModalVisible, setMemberOptionsModalVisible] = useState(false);
  const [selectedMember, setSelectedMember] = useState<any>(null);

  // Settings State
  const [settings, setSettings] = useState({
    onlyAdminsCanMessage: false,
    onlyAdminsCanEditInfo: false,
    onlyAdminsCanInvite: false,
    privacy: 'Public'
  });

  useFocusEffect(
    React.useCallback(() => {
      fetchGroupData();
    }, [id])
  );

  const fetchGroupData = async () => {
    try {
      setLoading(true);
      const [groupRes, profileRes] = await Promise.all([
        api.get(`/groups/${id}`),
        api.get('/users/profile')
      ]);
      setGroup(groupRes.data.data);
      setCurrentUser(profileRes.data.data);
      setEditName(groupRes.data.data.name);
      setEditDesc(groupRes.data.data.description || '');
      setSettings({
        onlyAdminsCanMessage: groupRes.data.data.onlyAdminsCanMessage || false,
        onlyAdminsCanEditInfo: groupRes.data.data.onlyAdminsCanEditInfo || false,
        onlyAdminsCanInvite: groupRes.data.data.onlyAdminsCanInvite || false,
        privacy: groupRes.data.data.privacy || 'Public'
      });
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Failed to load group details');
      router.back();
    } finally {
      setLoading(false);
    }
  };

  if (loading || !group || !currentUser) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const isOwner = group.owner._id === currentUser._id;
  const isAdmin = group.admins.some((a: any) => a._id === currentUser._id);

  const handleLeaveGroup = () => {
    Alert.alert('Leave Group', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: async () => {
        try {
          await api.post(`/groups/${id}/leave`);
          router.replace('/(tabs)/community');
        } catch (e) {
          Alert.alert('Error', 'Could not leave group');
        }
      }}
    ]);
  };

  const handleDeleteGroup = () => {
    Alert.alert('Delete Group', 'This will permanently delete the group.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await api.delete(`/groups/${id}`);
          router.replace('/(tabs)/community');
        } catch (e) {
          Alert.alert('Error', 'Could not delete group');
        }
      }}
    ]);
  };

  const handleUpdateInfo = async () => {
    try {
      await api.put(`/groups/${id}`, { name: editName, description: editDesc });
      Alert.alert('Success', 'Group info updated');
      setGroup({ ...group, name: editName, description: editDesc });
      setEditModalVisible(false);
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Failed to update group info');
    }
  };

  const handleToggleSetting = async (key: string, value: any) => {
    try {
      const newSettings = { ...settings, [key]: value };
      setSettings(newSettings);
      setGroup((prev: any) => ({ ...prev, [key]: value }));
      await api.put(`/groups/${id}`, { [key]: value });
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Failed to update setting');
      // Revert on failure
      setSettings(settings);
      setGroup((prev: any) => ({ ...prev, [key]: group[key] }));
    }
  };

  const handleManageAdmin = (userId: string, action: 'promote' | 'demote') => {
    Alert.alert(
      action === 'promote' ? 'Make Admin' : 'Remove Admin',
      `Are you sure you want to ${action} this user?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Yes', onPress: async () => {
          try {
            await api.post(`/groups/${id}/admins`, { userId, action });
            setMemberOptionsModalVisible(false);
            fetchGroupData(); // Refresh list
          } catch (e) {
            console.error(e);
            Alert.alert('Error', `Failed to ${action} user`);
          }
        }}
      ]
    );
  };

  const handleRemoveMember = (userId: string) => {
    Alert.alert(
      'Remove Member',
      'Are you sure you want to remove this member from the group?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Yes, Remove', style: 'destructive', onPress: async () => {
          try {
            await api.post(`/groups/${id}/members/${userId}/remove`);
            setMemberOptionsModalVisible(false);
            fetchGroupData(); // Refresh list
          } catch (e) {
            console.error(e);
            Alert.alert('Error', 'Failed to remove member');
          }
        }}
      ]
    );
  };

  const handleLongPressMember = (member: any) => {
    if (member._id === currentUser._id) return; // Can't manage self here
    if (member._id === group.owner._id) return; // Can't manage owner
    if (!isOwner && !isAdmin) return; // Only owner/admin can manage

    setSelectedMember(member);
    setMemberOptionsModalVisible(true);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Group Info</Text>
        {(!group.onlyAdminsCanEditInfo || isAdmin || isOwner) ? (
          <TouchableOpacity onPress={() => setEditModalVisible(true)}>
            <MaterialCommunityIcons name="pencil-outline" size={24} color={colors.primary} />
          </TouchableOpacity>
        ) : <View style={{ width: 24 }} />}
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topSection}>
          {group.avatar ? (
            <Image source={{ uri: group.avatar }} style={{ width: 100, height: 100, borderRadius: 50, marginBottom: 16 }} />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{group.name.charAt(0)}</Text>
            </View>
          )}
          <Text style={styles.groupName}>{group.name}</Text>
          <Text style={styles.groupMeta}>{group.members.length} Members • {group.privacy}</Text>
          {group.inviteHash && (!group.onlyAdminsCanInvite || isAdmin || isOwner) && (
            <Text style={styles.groupHash} selectable={true}>Invite Hash: {group.inviteHash}</Text>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Description</Text>
          <Text style={styles.sectionText}>{group.description || 'No description provided.'}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Details</Text>
          <View style={styles.detailRow}>
            <MaterialCommunityIcons name="book-education-outline" size={20} color={colors.textSecondary} />
            <Text style={styles.detailText}>Exam Focus: {group.examFocus || 'N/A'}</Text>
          </View>
          <View style={styles.detailRow}>
            <MaterialCommunityIcons name="calendar-outline" size={20} color={colors.textSecondary} />
            <Text style={styles.detailText}>Created: {new Date(group.createdAt).toLocaleDateString()}</Text>
          </View>
        </View>

        {isOwner && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Group Settings</Text>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingText}>Private Group</Text>
                <Text style={styles.settingSubtext}>Only approved members can join</Text>
              </View>
              <Switch 
                value={settings.privacy === 'Private'} 
                onValueChange={(val) => handleToggleSetting('privacy', val ? 'Private' : 'Public')} 
                trackColor={{ true: colors.primary }}
              />
            </View>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingText}>Only Admins Can Message</Text>
              </View>
              <Switch 
                value={settings.onlyAdminsCanMessage} 
                onValueChange={(val) => handleToggleSetting('onlyAdminsCanMessage', val)} 
                trackColor={{ true: colors.primary }}
              />
            </View>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingText}>Only Admins Can Edit Info</Text>
              </View>
              <Switch 
                value={settings.onlyAdminsCanEditInfo} 
                onValueChange={(val) => handleToggleSetting('onlyAdminsCanEditInfo', val)} 
                trackColor={{ true: colors.primary }}
              />
            </View>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingText}>Only Admins Can Invite</Text>
              </View>
              <Switch 
                value={settings.onlyAdminsCanInvite} 
                onValueChange={(val) => handleToggleSetting('onlyAdminsCanInvite', val)} 
                trackColor={{ true: colors.primary }}
              />
            </View>
          </View>
        )}

        {isAdmin && group.privacy === 'Private' && group.joinRequests?.length > 0 && (
          <TouchableOpacity style={styles.requestsBtn} onPress={() => setRequestsModalVisible(true)}>
            <MaterialCommunityIcons name="account-clock-outline" size={24} color={colors.primary} />
            <Text style={styles.requestsBtnText}>Review Join Requests ({group.joinRequests.length})</Text>
            <MaterialCommunityIcons name="chevron-right" size={24} color={colors.primary} />
          </TouchableOpacity>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Members ({group.members.length})</Text>
          {group.members.map((member: any) => {
            const isMemberOwner = member._id === group.owner._id;
            const isMemberAdmin = group.admins.some((a: any) => a._id === member._id);
            return (
              <TouchableOpacity 
                key={member._id} 
                style={styles.memberRow}
                onLongPress={() => handleLongPressMember(member)}
                delayLongPress={300}
                activeOpacity={0.7}
              >
                <View style={styles.memberAvatar}>
                  <Text style={styles.memberAvatarText}>{member.name.charAt(0)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.memberName}>{member.name} {member._id === currentUser._id && '(You)'}</Text>
                  <Text style={styles.memberId}>@{member.username}</Text>
                </View>
                {isMemberOwner ? (
                  <View style={styles.roleBadge}><Text style={styles.roleText}>Owner</Text></View>
                ) : isMemberAdmin ? (
                  <View style={[styles.roleBadge, { backgroundColor: '#e8f5e9' }]}><Text style={[styles.roleText, { color: '#2e7d32' }]}>Admin</Text></View>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.actionsSection}>
          <TouchableOpacity style={styles.actionBtn} onPress={handleLeaveGroup}>
            <MaterialCommunityIcons name="exit-to-app" size={24} color="#d32f2f" />
            <Text style={[styles.actionBtnText, { color: '#d32f2f' }]}>Leave Group</Text>
          </TouchableOpacity>
          {isOwner && (
            <TouchableOpacity style={styles.actionBtn} onPress={handleDeleteGroup}>
              <MaterialCommunityIcons name="delete-outline" size={24} color="#d32f2f" />
              <Text style={[styles.actionBtnText, { color: '#d32f2f' }]}>Delete Group</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* Edit Modal */}
      <Modal visible={editModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Edit Group Info</Text>
            <Text style={styles.label}>Group Name</Text>
            <TextInput style={styles.input} value={editName} onChangeText={setEditName} />
            <Text style={styles.label}>Description</Text>
            <TextInput style={[styles.input, { height: 80, textAlignVertical: 'top' }]} value={editDesc} onChangeText={setEditDesc} multiline />
            <TouchableOpacity style={styles.primaryBtn} onPress={handleUpdateInfo}>
              <Text style={{ color: '#fff', fontWeight: 'bold' }}>Save Changes</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditModalVisible(false)}>
              <Text style={{ color: colors.textSecondary, fontWeight: 'bold' }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Member Options Modal */}
      <Modal visible={memberOptionsModalVisible} animationType="fade" transparent>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setMemberOptionsModalVisible(false)}>
          <View style={[styles.modalContent, { marginTop: 'auto', marginBottom: 20 }]}>
            {selectedMember && (
              <>
                <Text style={[styles.modalTitle, { textAlign: 'center' }]}>Manage {selectedMember.name}</Text>
                
                {isOwner && (
                  group.admins.some((a: any) => a._id === selectedMember._id) ? (
                    <TouchableOpacity style={[styles.actionBtn, { borderColor: colors.primary, marginBottom: 8 }]} onPress={() => handleManageAdmin(selectedMember._id, 'demote')}>
                      <MaterialCommunityIcons name="account-minus-outline" size={24} color={colors.primary} />
                      <Text style={[styles.actionBtnText, { color: colors.primary }]}>Remove Admin Status</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity style={[styles.actionBtn, { borderColor: colors.primary, marginBottom: 8 }]} onPress={() => handleManageAdmin(selectedMember._id, 'promote')}>
                      <MaterialCommunityIcons name="account-star-outline" size={24} color={colors.primary} />
                      <Text style={[styles.actionBtnText, { color: colors.primary }]}>Make Admin</Text>
                    </TouchableOpacity>
                  )
                )}

                <TouchableOpacity style={[styles.actionBtn, { borderColor: '#d32f2f', marginBottom: 8 }]} onPress={() => handleRemoveMember(selectedMember._id)}>
                  <MaterialCommunityIcons name="account-remove-outline" size={24} color="#d32f2f" />
                  <Text style={[styles.actionBtnText, { color: '#d32f2f' }]}>Remove from Group</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.cancelBtn} onPress={() => setMemberOptionsModalVisible(false)}>
                  <Text style={{ color: colors.textSecondary, fontWeight: 'bold' }}>Cancel</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { padding: 4 },
  headerTitle: { ...typography.h3, color: colors.textPrimary },
  content: { paddingBottom: 40 },
  topSection: { alignItems: 'center', padding: 24, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border },
  avatar: { width: 100, height: 100, borderRadius: 50, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  avatarText: { fontSize: 40, fontWeight: '800', color: '#fff' },
  groupName: { fontSize: 24, fontWeight: '800', color: colors.textPrimary, textAlign: 'center', marginBottom: 4 },
  groupMeta: { fontSize: 14, color: colors.textSecondary, marginBottom: 8 },
  groupHash: { fontSize: 14, fontWeight: '600', color: colors.primary, backgroundColor: '#e3f2fd', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  section: { backgroundColor: '#fff', marginTop: 12, padding: 20, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.primaryDark, marginBottom: 12 },
  sectionText: { fontSize: 14, color: colors.textPrimary, lineHeight: 22 },
  detailRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  detailText: { fontSize: 14, color: colors.textPrimary, marginLeft: 12 },
  memberRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  memberAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#e0e0e0', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  memberAvatarText: { fontWeight: '700', fontSize: 16 },
  memberName: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  memberId: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  roleBadge: { backgroundColor: '#e3f2fd', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  roleText: { color: colors.primary, fontSize: 10, fontWeight: '800' },
  actionsSection: { marginTop: 24, paddingHorizontal: 20 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 12, borderWidth: 1, borderColor: '#ffcdd2' },
  actionBtnText: { fontSize: 16, fontWeight: '700', marginLeft: 12 },
  requestsBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#e3f2fd', marginHorizontal: 20, marginTop: 16, padding: 16, borderRadius: 12 },
  requestsBtnText: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.primary, marginLeft: 12 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#fff', borderRadius: 16, padding: 24 },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 8, marginTop: 12 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 12, backgroundColor: '#fafafa' },
  primaryBtn: { backgroundColor: colors.primary, padding: 14, borderRadius: 8, alignItems: 'center', marginTop: 24 },
  cancelBtn: { padding: 14, alignItems: 'center', marginTop: 8 },
  settingRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  settingText: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  settingSubtext: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  manageAdminBtn: { marginLeft: 12, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: colors.primary },
  manageAdminText: { fontSize: 10, fontWeight: '700', color: colors.primary }
});
