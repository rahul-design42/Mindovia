import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Switch, ActivityIndicator, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../../services/api';
import { colors, typography } from '../../theme';

export default function PrivacySettingsScreen() {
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

  const toggleSetting = async (key: string, value: boolean | string) => {
    setSettings((prev: any) => ({ ...prev, [key]: value }));
    try {
      await api.put('/community/settings', { [key]: value });
    } catch (e) {
      console.error(e);
      // Let's not revert string values for simplicity right now
    }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>;

  const DropdownSetting = ({ label, value, onChangeKey }: { label: string, value: string, onChangeKey: string }) => {
    // A simplified dropdown UI that cycles through values
    const cycleValue = () => {
      const vals = ['everyone', 'contacts', 'nobody'];
      const next = vals[(vals.indexOf(value) + 1) % 3];
      toggleSetting(onChangeKey, next);
    };

    return (
      <TouchableOpacity style={styles.settingRow} onPress={cycleValue}>
        <Text style={styles.settingLabel}>{label}</Text>
        <Text style={styles.settingValue}>{value}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["bottom"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Privacy</Text>
      </View>
      
      <View style={styles.content}>
        <Text style={styles.sectionTitle}>Visibility</Text>
        <DropdownSetting label="Last Seen" value={settings.privacyLastSeen} onChangeKey="privacyLastSeen" />
        <DropdownSetting label="Online Status" value={settings.privacyOnlineStatus} onChangeKey="privacyOnlineStatus" />
        <DropdownSetting label="Who can message me" value={settings.privacyMessageMe} onChangeKey="privacyMessageMe" />
        <DropdownSetting label="Who can add me to groups" value={settings.privacyAddGroups} onChangeKey="privacyAddGroups" />

        <Text style={[styles.sectionTitle, { marginTop: 20 }]}>Messaging</Text>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>Read Receipts</Text>
          <Switch 
            value={settings.readReceipts} 
            onValueChange={(val) => toggleSetting('readReceipts', val)} 
            trackColor={{ false: '#e0e0e0', true: colors.primary }}
          />
        </View>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>Typing Indicators</Text>
          <Switch 
            value={settings.typingIndicators} 
            onValueChange={(val) => toggleSetting('typingIndicators', val)} 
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
  sectionTitle: { fontSize: 13, fontWeight: '700', color: colors.textSecondary, marginBottom: 8, textTransform: 'uppercase' },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 12 },
  settingLabel: { fontSize: 16, color: colors.textPrimary, fontWeight: '500' },
  settingValue: { fontSize: 16, color: colors.primary, textTransform: 'capitalize' }
});
