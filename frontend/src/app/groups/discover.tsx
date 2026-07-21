import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, typography, borderRadii } from '../../theme';
import api from '../../services/api';

export default function DiscoverGroupsScreen() {
  const router = useRouter();
  const [link, setLink] = useState('');
  const [loading, setLoading] = useState(false);
  const [group, setGroup] = useState<any>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const searchHash = async () => {
    if (!link.trim()) return;
    setLoading(true);
    setHasSearched(true);
    setGroup(null);
    try {
      const res = await api.get(`/groups/link/${link.trim()}`);
      setGroup(res.data.data);
    } catch (e: any) {
      if (e.response?.status !== 404) {
        console.error(e);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    try {
      if (group.privacy === 'Public') {
        await api.post(`/groups/${group.id}/join`);
        Alert.alert('Success', 'You have joined the group!');
        router.push(`/chat/${group.id}?type=group&name=${group.name}`);
      } else {
        await api.post(`/groups/${group.id}/request`);
        Alert.alert('Request Sent', 'Your request to join has been sent to the group admins.');
        setGroup({ ...group, hasRequested: true });
      }
    } catch (e: any) {
      Alert.alert('Error', e.response?.data?.message || 'Could not join group');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Discover Groups</Text>
      </View>

      <View style={styles.searchSection}>
        <Text style={styles.label}>Enter Group Invite Link</Text>
        <View style={styles.searchBar}>
          <MaterialCommunityIcons name="link" size={24} color={colors.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Enter invite link (e.g. ABX92JK)"
            value={link}
            onChangeText={(text) => { setLink(text); setGroup(null); }}
            onSubmitEditing={searchHash}
            autoCapitalize="characters"
            returnKeyType="search"
          />
          <TouchableOpacity style={styles.searchBtn} onPress={searchHash}>
            <Text style={{ color: '#fff', fontWeight: 'bold' }}>Find</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.helperText}>Ask group members to share their unique Invite Link to join private or hidden groups.</Text>
      </View>

      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} />
        ) : group ? (
          <View style={styles.groupCard}>
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarText}>{group.name.charAt(0)}</Text>
            </View>
            <Text style={styles.groupName}>{group.name}</Text>
            <Text style={styles.groupMeta}>{group.membersCount} Members • {group.privacy}</Text>
            {group.description ? <Text style={styles.groupDesc}>{group.description}</Text> : null}

            {group.isMember ? (
              <TouchableOpacity style={[styles.joinBtn, { backgroundColor: colors.border }]} disabled>
                <Text style={[styles.joinBtnText, { color: colors.textSecondary }]}>Already Joined</Text>
              </TouchableOpacity>
            ) : group.hasRequested ? (
              <TouchableOpacity style={[styles.joinBtn, { backgroundColor: '#e3f2fd' }]} disabled>
                <Text style={[styles.joinBtnText, { color: colors.primary }]}>Request Pending</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.joinBtn} onPress={handleJoin}>
                <Text style={styles.joinBtnText}>{group.privacy === 'Public' ? 'Join Group' : 'Request to Join'}</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : hasSearched ? (
          <View style={styles.center}>
            <MaterialCommunityIcons name="alert-circle-outline" size={64} color={colors.border} />
            <Text style={styles.emptyText}>No group found with this invite link.</Text>
          </View>
        ) : (
          <View style={styles.center}>
            <MaterialCommunityIcons name="link-variant" size={64} color={colors.border} />
            <Text style={styles.emptyText}>Enter a valid invite link to view group details.</Text>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { marginRight: 16 },
  headerTitle: { ...typography.h3, color: colors.textPrimary },
  searchSection: { padding: 20, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border },
  label: { fontSize: 14, fontWeight: '700', color: colors.textPrimary, marginBottom: 8 },
  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fafafa', borderWidth: 1, borderColor: colors.border, borderRadius: borderRadii.m, paddingHorizontal: 12, height: 50 },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 16, color: colors.textPrimary },
  searchBtn: { backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  helperText: { fontSize: 13, color: colors.textSecondary, marginTop: 12, lineHeight: 18 },
  content: { flex: 1, padding: 20 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  emptyText: { marginTop: 16, fontSize: 16, color: colors.textSecondary, textAlign: 'center', fontWeight: '500' },
  groupCard: { backgroundColor: '#fff', borderRadius: borderRadii.l, padding: 24, alignItems: 'center', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4 },
  avatarPlaceholder: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  avatarText: { fontSize: 32, fontWeight: '700', color: '#fff' },
  groupName: { fontSize: 20, fontWeight: '800', color: colors.textPrimary, textAlign: 'center' },
  groupMeta: { fontSize: 14, color: colors.textSecondary, marginTop: 4, marginBottom: 12 },
  groupDesc: { fontSize: 14, color: colors.textPrimary, textAlign: 'center', marginBottom: 20, lineHeight: 22 },
  joinBtn: { backgroundColor: colors.primary, width: '100%', padding: 14, borderRadius: 12, alignItems: 'center' },
  joinBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 }
});
