// @ts-nocheck
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../../services/api';
import { colors, typography } from '../../theme';

export default function MutedChatsScreen() {
  const router = useRouter();
  const [chats, setChats] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMuted();
  }, []);

  const fetchMuted = async () => {
    try {
      const res = await api.get('/chats?muted=true');
      setChats(res.data?.data || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleUnmute = async (chatId: string) => {
    try {
      await api.post(`/chats/${chatId}/mute`, { duration: 'unmute' });
      setChats(prev => prev.filter(c => c.id !== chatId));
    } catch (e) {
      console.error(e);
    }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>;

  return (
    <SafeAreaView style={styles.container} edges={["bottom"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Muted Chats</Text>
      </View>
      
      <FlatList
        data={chats}
        keyExtractor={item => item.id}
        contentContainerStyle={{ padding: 20 }}
        ListEmptyComponent={<Text style={styles.emptyText}>No muted chats.</Text>}
        renderItem={({ item }) => {
          return (
            <TouchableOpacity 
              style={styles.card}
              onPress={() => router.push({ pathname: `/chat/${item.id}`, params: { name: item.name, avatar: item.avatar } })}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{item.name?.charAt(0) || 'U'}</Text>
              </View>
              <View style={styles.info}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.date}>Muted</Text>
              </View>
              <TouchableOpacity style={styles.unmuteBtn} onPress={() => handleUnmute(item.id)}>
                <Text style={styles.unmuteBtnText}>Unmute</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { paddingTop: 45, paddingBottom: 15, paddingHorizontal: 20, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { marginRight: 16 },
  headerTitle: { ...typography.h4, fontWeight: '700', color: colors.textPrimary },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#ff9800', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  info: { flex: 1 },
  name: { fontSize: 16, fontWeight: '600', color: colors.textPrimary },
  date: { fontSize: 13, color: colors.textSecondary, marginTop: 4 },
  unmuteBtn: { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#fff3e0', borderRadius: 20 },
  unmuteBtnText: { color: '#ff9800', fontWeight: '600' },
  emptyText: { textAlign: 'center', color: colors.textSecondary, marginTop: 40 }
});
