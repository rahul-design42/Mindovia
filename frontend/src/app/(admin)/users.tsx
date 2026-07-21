import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { colors, typography, borderRadii, shadows } from '../../theme';
import api from '../../services/api';

export default function AdminUsersScreen() {
  const router = useRouter();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useFocusEffect(
    useCallback(() => {
      const fetchUsers = async () => {
        try {
          const res = await api.get('/users/admin/all');
          const sortedUsers = res.data.data.sort((a: any, b: any) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
          setUsers(sortedUsers);
        } catch (err) {
          console.error(err);
        } finally {
          setLoading(false);
        }
      };
      fetchUsers();
    }, [])
  );

  const filteredUsers = users.filter(u => {
    const query = searchQuery.toLowerCase();
    const nameMatch = u.name?.toLowerCase().includes(query);
    const emailMatch = u.email?.toLowerCase().includes(query);
    const idMatch = u.username?.toLowerCase().includes(query) || u._id?.toLowerCase().includes(query);
    return nameMatch || emailMatch || idMatch;
  });

  const renderUser = ({ item }: { item: any }) => {
    return (
      <TouchableOpacity style={styles.userCard} onPress={() => router.push(`/(admin)/user/${item._id}`)}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{item.name ? item.name.charAt(0).toUpperCase() : 'U'}</Text>
        </View>
        <View style={styles.userInfo}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={styles.userName}>{item.name}</Text>
            {item.role && item.role !== 'user' && (
              <View style={[styles.roleBadge, item.role === 'admin' ? styles.roleAdmin : styles.roleMod]}>
                <Text style={styles.roleText}>{item.role.toUpperCase()}</Text>
              </View>
            )}
          </View>
          <Text style={styles.userEmail} numberOfLines={1} ellipsizeMode="tail">{item.email}</Text>
          <Text style={styles.userId} numberOfLines={1} ellipsizeMode="tail">@{item.username}</Text>
        </View>
        <View style={styles.viewBtn}>
          <Text style={styles.viewBtnText}>View</Text>
          <MaterialCommunityIcons name="chevron-right" size={16} color={colors.primary} />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>User Management</Text>
      </View>

      <View style={styles.searchContainer}>
        <MaterialCommunityIcons name="magnify" size={20} color={colors.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name, email, or ID..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholderTextColor={colors.textSecondary}
          autoCapitalize="none"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <MaterialCommunityIcons name="close-circle" size={20} color={colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filteredUsers}
          keyExtractor={(item) => item._id}
          renderItem={renderUser}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No users found.</Text>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 20, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { marginRight: 16 },
  headerTitle: { ...typography.h3, fontWeight: '800', color: colors.textPrimary },
  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', margin: 20, marginBottom: 0, paddingHorizontal: 16, height: 48, borderRadius: borderRadii.m, borderWidth: 1, borderColor: colors.border, ...shadows.small },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 14, color: colors.textPrimary },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: 20, paddingBottom: 40 },
  userCard: { backgroundColor: '#fff', borderRadius: borderRadii.m, padding: 16, marginBottom: 12, flexDirection: 'row', alignItems: 'center', ...shadows.small },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primaryDark, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  avatarText: { ...typography.h4, color: '#fff', fontWeight: '800' },
  userInfo: { flex: 1 },
  userName: { ...typography.body, color: colors.textPrimary, fontWeight: '700' },
  roleBadge: { marginLeft: 8, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  roleAdmin: { backgroundColor: '#ffebee' },
  roleMod: { backgroundColor: '#e8f5e9' },
  roleText: { fontSize: 9, fontWeight: '800', color: colors.textPrimary },
  userEmail: { ...typography.caption, color: colors.textSecondary },
  userId: { fontSize: 10, color: colors.textSecondary, marginTop: 2, fontFamily: 'monospace' },
  viewBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f0f4f8', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  viewBtnText: { ...typography.caption, color: colors.primary, fontWeight: '700', marginRight: 4 },
  emptyText: { textAlign: 'center', ...typography.body, color: colors.textSecondary, marginTop: 40 }
});
