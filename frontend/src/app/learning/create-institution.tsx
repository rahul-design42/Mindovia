import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { colors, typography, borderRadii, spacing } from '../../theme';
import { Button } from '../../components/common/Button';
import { InstitutionForm, InstitutionData } from '../../components/InstitutionForm/InstitutionForm';
import api from '../../services/api';

export default function CreateInstitutionScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  
  const [instData, setInstData] = useState<InstitutionData>({
    name: '', type: 'Academy', description: '', logo: null, banner: null, 
    email: '', phoneCode: '', phone: '', website: '', country: '', state: '', city: '', address: '', postalCode: ''
  });
  
  const [popup, setPopup] = useState<{visible: boolean, title: string, message: string, type: 'error' | 'success', onConfirm?: () => void}>({ visible: false, title: '', message: '', type: 'error' });

  const showPopup = (title: string, message: string, type: 'error' | 'success' = 'error', onConfirm?: () => void) => {
    setPopup({ visible: true, title, message, type, onConfirm });
  };

  const closePopup = () => {
    setPopup(prev => ({ ...prev, visible: false }));
    if (popup.onConfirm) popup.onConfirm();
  };

  const handleCreate = async () => {
      if (!instData.name.trim()) {
        showPopup('Missing Field', 'Please enter the name of your institution');
        return;
      }
      if (!instData.email.trim() || !instData.phoneCode.trim() || !instData.phone.trim()) {
        showPopup('Missing Field', 'Official Email, Phone Code, and Phone are required');
        return;
      }
      if (!instData.country.trim() || !instData.state.trim() || !instData.city.trim()) {
        showPopup('Missing Field', 'Country, State, and City are required for institutions');
        return;
      }
      if (!instData.address.trim() || !instData.postalCode.trim()) {
        showPopup('Missing Field', 'Complete Address and Postal Code are required');
        return;
      }

      const fullNumber = `${instData.phoneCode}${instData.phone}`;
      const phoneNumberObj = parsePhoneNumberFromString(fullNumber, (instData.country || undefined) as any);
      const phoneDigits = instData.phone.replace(/[^0-9]/g, '');
      
      if (!instData.phoneCode || !phoneNumberObj || !phoneNumberObj.isValid() || phoneDigits.length !== 10) {
        showPopup('Invalid Input', 'Please enter a valid Country Code and a 10-digit Phone Number');
        return;
      }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('institutionName', instData.name);
      formData.append('institutionType', instData.type);
      formData.append('description', instData.description);
      formData.append('officialEmail', instData.email);
      formData.append('officialPhone', `${instData.phoneCode} ${instData.phone}`);
      formData.append('website', instData.website);
      formData.append('country', instData.country);
      formData.append('state', instData.state);
      formData.append('city', instData.city);
      formData.append('address', instData.address);
      formData.append('postalCode', instData.postalCode);

      if (instData.logo) {
          const ext = instData.logo.uri.split('.').pop() || 'jpeg';
          formData.append('logo', {
            uri: Platform.OS === 'ios' ? instData.logo.uri.replace('file://', '') : instData.logo.uri,
            name: `logo.${ext}`,
            type: `image/${ext}`
          } as any);
      }
      if (instData.banner) {
          const ext = instData.banner.uri.split('.').pop() || 'jpeg';
          formData.append('banner', {
            uri: Platform.OS === 'ios' ? instData.banner.uri.replace('file://', '') : instData.banner.uri,
            name: `banner.${ext}`,
            type: `image/${ext}`
          } as any);
      }

      await api.post('/institutions', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      showPopup('Success', 'Your institution workspace has been successfully created!', 'success', () => {
        router.replace('/(tabs)/learning');
      });
    } catch (e: any) {
      showPopup('Error', e.response?.data?.message || 'Failed to create institution');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Create Institution</Text>
      </View>

      <KeyboardAwareScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <View style={styles.iconContainer}>
            <MaterialCommunityIcons name="domain-plus" size={48} color={colors.primary} />
          </View>
          <Text style={styles.title}>Institution Details</Text>
          <Text style={styles.subtitle}>Set up your organization's digital workspace.</Text>
          
          <InstitutionForm data={instData} onChange={setInstData} />
          
          <Button 
            title={loading ? "Creating..." : "Create Workspace"} 
            onPress={handleCreate} 
            disabled={loading}
            style={{ marginTop: spacing.xl }}
          />
        </View>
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
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
  modalContent: { backgroundColor: '#fff', borderRadius: borderRadii.l, padding: spacing.xl, alignItems: 'center', width: '100%', elevation: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12 },
  modalIconContainer: { marginBottom: spacing.m },
  modalTitle: { ...typography.h5, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.s, textAlign: 'center' },
  modalMessage: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.xl, lineHeight: 22 },
  modalBtn: { paddingVertical: 12, paddingHorizontal: 32, borderRadius: 24, minWidth: 120, alignItems: 'center' },
  modalBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 }
});
