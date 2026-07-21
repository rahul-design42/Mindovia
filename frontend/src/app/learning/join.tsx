import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Image, Modal } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { colors, typography, borderRadii, spacing } from '../../theme';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import api from '../../services/api';

export default function JoinInstitutionScreen() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  
  const [institutionInfo, setInstitutionInfo] = useState<{
    institutionName: string;
    logo?: string;
    requiredJoiningFields: string[];
  } | null>(null);

  const [submittedData, setSubmittedData] = useState<Record<string, string>>({});
  const [popup, setPopup] = useState<{visible: boolean, title: string, message: string, type: 'error' | 'success', onConfirm?: () => void}>({ visible: false, title: '', message: '', type: 'error' });

  const showPopup = (title: string, message: string, type: 'error' | 'success' = 'error', onConfirm?: () => void) => {
    setPopup({ visible: true, title, message, type, onConfirm });
  };

  const closePopup = () => {
    setPopup(prev => ({ ...prev, visible: false }));
    if (popup.onConfirm) popup.onConfirm();
  };

  const handleValidateCode = async () => {
    if (!joinCode.trim()) {
      showPopup('Invalid Code', 'Please enter a valid invite code.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.get(`/institutions/join-info?code=${joinCode}`);
      setInstitutionInfo(res.data.data);
      // Initialize form fields
      const initData: Record<string, string> = {};
      res.data.data.requiredJoiningFields.forEach((field: string) => {
        initData[field] = '';
      });
      setSubmittedData(initData);
      setStep(2);
    } catch (e: any) {
      showPopup('Error', e.response?.data?.message || 'Invalid or expired invite code');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitRequest = async () => {
    // Validate all required fields
    for (const field of institutionInfo?.requiredJoiningFields || []) {
      if (!submittedData[field] || !submittedData[field].trim()) {
        showPopup('Missing Information', `Please provide your ${field}`);
        return;
      }
    }

    setLoading(true);
    try {
      await api.post('/institutions/join', {
        joinCode,
        submittedData
      });
      showPopup('Request Submitted', 'Your request is now pending approval by the institution administrators.', 'success', () => {
        router.replace('/(tabs)/learning');
      });
    } catch (e: any) {
      showPopup('Error', e.response?.data?.message || 'Failed to submit request');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => {
          if (step === 2) setStep(1);
          else router.back();
        }}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Join Institution</Text>
      </View>

      <KeyboardAwareScrollView contentContainerStyle={styles.content}>
        {step === 1 ? (
          <View style={styles.card}>
            <View style={styles.iconContainer}>
              <MaterialCommunityIcons name="domain" size={48} color={colors.primary} />
            </View>
            <Text style={styles.title}>Enter Invite Code</Text>
            <Text style={styles.subtitle}>Ask your teacher or administrator for the institution's joining code.</Text>
            
            <Input 
              placeholder="e.g., PW-AB7K9X" 
              value={joinCode} 
              onChangeText={setJoinCode} 
              autoCapitalize="characters"
              leftIcon={<MaterialCommunityIcons name="key-outline" size={20} color={colors.textSecondary} />}
            />
            
            <Button 
              title={loading ? "Verifying..." : "Verify Code"} 
              onPress={handleValidateCode} 
              disabled={loading}
              style={{ marginTop: spacing.m }}
            />
          </View>
        ) : (
          <View style={styles.card}>
            <View style={styles.instHeader}>
              {institutionInfo?.logo ? (
                <Image source={{ uri: institutionInfo.logo }} style={styles.logo} />
              ) : (
                <View style={styles.logoPlaceholder}>
                  <MaterialCommunityIcons name="domain" size={24} color={colors.primary} />
                </View>
              )}
              <Text style={styles.instName}>{institutionInfo?.institutionName}</Text>
            </View>

            <Text style={styles.title}>Academic Details</Text>
            <Text style={styles.subtitle}>Please provide the following information required by this institution to process your enrollment.</Text>
            
            {institutionInfo?.requiredJoiningFields.map(field => (
              <Input 
                key={field}
                label={field + " *"}
                placeholder={`Enter your ${field.toLowerCase()}`}
                value={submittedData[field] || ''}
                onChangeText={(val) => setSubmittedData({ ...submittedData, [field]: val })}
              />
            ))}
            
            {institutionInfo?.requiredJoiningFields.length === 0 && (
              <View style={styles.noFieldsAlert}>
                <MaterialCommunityIcons name="information-outline" size={20} color={colors.primary} />
                <Text style={styles.noFieldsText}>No additional academic details are required.</Text>
              </View>
            )}

            <Button 
              title={loading ? "Submitting..." : "Submit Join Request"} 
              onPress={handleSubmitRequest} 
              disabled={loading}
              style={{ marginTop: spacing.l }}
            />
          </View>
        )}
      </KeyboardAwareScrollView>

      <Modal visible={popup.visible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalIconContainer}>
              <MaterialCommunityIcons 
                name={popup.type === 'success' ? 'check-circle' : 'alert-circle'} 
                size={48} 
                color={popup.type === 'success' ? '#4caf50' : colors.primary} 
              />
            </View>
            <Text style={styles.modalTitle}>{popup.title}</Text>
            <Text style={styles.modalMessage}>{popup.message}</Text>
            <TouchableOpacity style={[styles.modalBtn, { backgroundColor: popup.type === 'success' ? '#4caf50' : colors.primary }]} onPress={closePopup}>
              <Text style={styles.modalBtnText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 60, paddingHorizontal: spacing.m, paddingBottom: spacing.s, backgroundColor: '#ffffff', zIndex: 11, borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { padding: spacing.xs, marginRight: spacing.s },
  headerTitle: { ...typography.h5, fontWeight: '800', color: colors.textPrimary },
  content: { padding: spacing.l, paddingBottom: 100 },
  card: { backgroundColor: '#fff', borderRadius: borderRadii.l, padding: spacing.xl, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8 },
  iconContainer: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#e3f2fd', justifyContent: 'center', alignItems: 'center', alignSelf: 'center', marginBottom: spacing.l },
  title: { ...typography.h4, color: colors.textPrimary, textAlign: 'center', marginBottom: spacing.xs, fontWeight: '800' },
  subtitle: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.xl, lineHeight: 22 },
  instHeader: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8fafc', padding: spacing.m, borderRadius: borderRadii.m, marginBottom: spacing.xl },
  logo: { width: 48, height: 48, borderRadius: 24, marginRight: spacing.m },
  logoPlaceholder: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#e3f2fd', justifyContent: 'center', alignItems: 'center', marginRight: spacing.m },
  instName: { ...typography.h6, color: colors.primaryDark, fontWeight: '700', flex: 1 },
  noFieldsAlert: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#e3f2fd', padding: spacing.m, borderRadius: borderRadii.m, marginBottom: spacing.m },
  noFieldsText: { ...typography.body, color: colors.primaryDark, marginLeft: spacing.s, flex: 1 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
  modalContent: { backgroundColor: '#fff', borderRadius: borderRadii.l, padding: spacing.xl, alignItems: 'center', width: '100%', elevation: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12 },
  modalIconContainer: { marginBottom: spacing.m },
  modalTitle: { ...typography.h5, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.s, textAlign: 'center' },
  modalMessage: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.xl, lineHeight: 22 },
  modalBtn: { paddingVertical: 12, paddingHorizontal: 32, borderRadius: 24, minWidth: 120, alignItems: 'center' },
  modalBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 }
});
