// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../../services/api';
import { colors, typography } from '../../theme';
import { Alert } from 'react-native';

export default function ArchivedGroupsScreen() {
  const router = useRouter();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchGroups = () => {
    setLoading(true);
    api.get('/groups?archived=true')
      .then(res => setGroups(res.data.data || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchGroups();
  }, []);

  const handleLongPress = (group: any) => {
    Alert.alert(
      'Unarchive Group',
      `Do you want to unarchive ${group.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Unarchive', 
          onPress: async () => {
            try {
              await api.post(`/groups/${group.id}/archive`); // The same endpoint toggles archive status
              fetchGroups();
            } catch (e) {
              console.error(e);
              Alert.alert('Error', 'Failed to unarchive group');
            }
          }
        }
      ]
    );
  };

  const renderItem = ({ item }: any) => (
    <TouchableOpacity 
      style={styles.row} 
      onPress={() => router.push({ pathname: `/chat/${item.id}`, params: { type: 'group', name: item.name, avatar: item.avatar || '' } })}
      onLongPress={() => handleLongPress(item)}
      delayLongPress={300}
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{item.name.charAt(0)}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{item.name}</Text>
        <Text style={styles.subtitle} numberOfLines={1}>{item.lastMessage}</Text>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Archived Groups</Text>
      </View>
      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
      ) : groups.length === 0 ? (
        <View style={styles.empty}>
          <MaterialCommunityIcons name="archive-outline" size={48} color={colors.textSecondary} />
          <Text style={styles.emptyText}>No archived groups</Text>
        </View>
      ) : (
        <FlatList data={groups} keyExtractor={item => item.id} renderItem={renderItem} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { padding: 4, marginRight: 12 },
  title: { ...typography.h3, color: colors.textPrimary },
  row: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarText: { color: '#fff', fontSize: 20, fontWeight: '700' },
  name: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  subtitle: { fontSize: 14, color: colors.textSecondary, marginTop: 4 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { marginTop: 12, fontSize: 16, color: colors.textSecondary, fontWeight: '600' }
});
