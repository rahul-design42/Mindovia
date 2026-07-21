import React, { useState } from 'react';
import { View, Text, StyleSheet, Dimensions, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii } from '../../theme';
import { Button } from '../../components/common/Button';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

const { width } = Dimensions.get('window');

export default function RestoreScreen() {
  const router = useRouter();
  const { user, signOut, updateUser } = useAuth();
  const [loading, setLoading] = useState(false);

  const calculateRemainingDays = () => {
    if (!user?.recoveryEndsAt) return 0;
    const end = new Date(user.recoveryEndsAt).getTime();
    const now = new Date().getTime();
    const diff = end - now;
    return Math.max(0, Math.ceil(diff / (1000 * 3600 * 24)));
  };

  const daysRemaining = calculateRemainingDays();

  const handleRestore = async () => {
    setLoading(true);
    try {
      const res = await api.post('/account/cancel-delete');
      if (res.data?.success) {
        updateUser(res.data.data.user);
        Alert.alert('Welcome Back!', 'Your account has been fully restored.');
        router.replace('/(tabs)');
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to restore account');
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    router.replace('/login');
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <MaterialCommunityIcons name="account-clock" size={64} color="#fca311" />
        </View>
        <Text style={styles.title}>Account Scheduled for Deletion</Text>
        
        <Text style={styles.subtitle}>
          Your account is currently in its recovery period. 
          You have <Text style={{fontWeight: 'bold', color: '#d32f2f'}}>{daysRemaining} days</Text> remaining before it is permanently deleted.
        </Text>

        <View style={styles.infoBox}>
          <MaterialCommunityIcons name="information-outline" size={20} color={colors.primary} />
          <Text style={styles.infoText}>
            Restoring your account will cancel the deletion process, reactivate your profile, and restore your access to all memberships and institutions.
          </Text>
        </View>

        <View style={styles.actions}>
          <Button 
            title={loading ? "Restoring..." : "Restore Account"} 
            onPress={handleRestore}
            style={styles.restoreBtn}
            disabled={loading}
          />
          <Button 
            title="Sign Out" 
            onPress={handleLogout}
            style={styles.logoutBtn}
            textStyle={{ color: colors.textSecondary }}
            disabled={loading}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f4f6f8',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  content: {
    backgroundColor: '#fff',
    borderRadius: borderRadii.l,
    padding: 32,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  iconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(252, 163, 17, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    ...typography.h4,
    color: colors.primaryDark,
    textAlign: 'center',
    marginBottom: 16,
    fontWeight: '800',
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: '#e3f2fd',
    padding: 16,
    borderRadius: borderRadii.m,
    marginBottom: 32,
  },
  infoText: {
    flex: 1,
    ...typography.caption,
    color: '#1565c0',
    marginLeft: 12,
    lineHeight: 18,
  },
  actions: {
    width: '100%',
  },
  restoreBtn: {
    backgroundColor: colors.primary,
    marginBottom: 16,
  },
  logoutBtn: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: colors.border,
  }
});
