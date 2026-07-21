import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Switch, ActivityIndicator, Alert, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../../services/api';
import { colors, typography } from '../../theme';

export default function GroupPrivacySettingsScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState({
    addMeToGroups: 'Everyone'
  });

  useEffect(() => {
    api.get('/users/profile')
      .then(res => {
        setSettings({
          addMeToGroups: res.data.data.privacySettings?.addMeToGroups || 'Everyone'
        });
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleToggle = async (val: string) => {
    const prev = { ...settings };
    setSettings({ addMeToGroups: val });
    try {
      await api.put('/users/profile', { privacySettings: { ...prev, addMeToGroups: val } });
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Failed to update settings');
      setSettings(prev);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Group Privacy Settings</Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <View style={styles.content}>
          <Text style={styles.sectionTitle}>Who can add me to groups?</Text>
          <View style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingText}>Everyone</Text>
              <Text style={styles.settingSub}>Anyone can add you directly to groups</Text>
            </View>
            <Switch 
              value={settings.addMeToGroups === 'Everyone'} 
              onValueChange={() => handleToggle('Everyone')} 
              trackColor={{ true: colors.primary }}
            />
          </View>
          <View style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingText}>Only by Invite</Text>
              <Text style={styles.settingSub}>Users can only send you group invites</Text>
            </View>
            <Switch 
              value={settings.addMeToGroups === 'Invite'} 
              onValueChange={() => handleToggle('Invite')} 
              trackColor={{ true: colors.primary }}
            />
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { padding: 4, marginRight: 12 },
  title: { ...typography.h3, color: colors.textPrimary },
  content: { padding: 20 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.primaryDark, marginBottom: 16 },
  settingRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  settingText: { fontSize: 16, fontWeight: '600', color: colors.textPrimary },
  settingSub: { fontSize: 13, color: colors.textSecondary, marginTop: 4 }
});
