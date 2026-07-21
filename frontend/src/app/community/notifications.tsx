import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Switch, ActivityIndicator, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../../services/api';
import { colors, typography } from '../../theme';

export default function NotificationSettingsScreen() {
  const router = useRouter();
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const res = await api.get('/community/settings');
      setSettings(res.data?.data || {});
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const toggleSetting = async (key: string, value: boolean) => {
    setSettings((prev: any) => ({ ...prev, [key]: value }));
    try {
      await api.put('/community/settings', { [key]: value });
    } catch (e) {
      console.error(e);
      // Revert if error
      setSettings((prev: any) => ({ ...prev, [key]: !value }));
    }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>;

  return (
    <SafeAreaView style={styles.container} edges={["bottom"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notifications</Text>
      </View>
      
      <View style={styles.content}>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>Message Notifications</Text>
          <Switch 
            value={settings.notificationsEnabled} 
            onValueChange={(val) => toggleSetting('notificationsEnabled', val)} 
            trackColor={{ false: '#e0e0e0', true: colors.primary }}
          />
        </View>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>Sound</Text>
          <Switch 
            value={settings.soundEnabled} 
            onValueChange={(val) => toggleSetting('soundEnabled', val)} 
            trackColor={{ false: '#e0e0e0', true: colors.primary }}
          />
        </View>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>Vibration</Text>
          <Switch 
            value={settings.vibrationEnabled} 
            onValueChange={(val) => toggleSetting('vibrationEnabled', val)} 
            trackColor={{ false: '#e0e0e0', true: colors.primary }}
          />
        </View>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>Preview Messages</Text>
          <Switch 
            value={settings.previewEnabled} 
            onValueChange={(val) => toggleSetting('previewEnabled', val)} 
            trackColor={{ false: '#e0e0e0', true: colors.primary }}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { paddingTop: 45, paddingBottom: 15, paddingHorizontal: 20, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { marginRight: 16 },
  headerTitle: { ...typography.h4, fontWeight: '700', color: colors.textPrimary },
  content: { padding: 20 },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 12 },
  settingLabel: { fontSize: 16, color: colors.textPrimary, fontWeight: '500' }
});
