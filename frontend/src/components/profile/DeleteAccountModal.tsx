import React, { useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, TextInput, ActivityIndicator, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { typography, colors, borderRadii, spacing } from '../../theme';
import api from '../../services/api';

interface DeleteAccountModalProps {
  visible: boolean;
  user: any;
  onClose: () => void;
  onSuccess: () => void;
}

export default function DeleteAccountModal({ visible, user, onClose, onSuccess }: DeleteAccountModalProps) {
  const [step, setStep] = useState<number | string>(1);
  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [loading, setLoading] = useState(false);
  const [institutionAction, setInstitutionAction] = useState<'transfer' | 'close' | undefined>();
  const [deletionInfo, setDeletionInfo] = useState<any>(null);
  const [fetchingInfo, setFetchingInfo] = useState(true);

  React.useEffect(() => {
    if (visible) {
      setStep(1);
      setPassword('');
      setConfirmText('');
      setInstitutionAction(undefined);
      fetchDeletionInfo();
    }
  }, [visible]);

  const fetchDeletionInfo = async () => {
    try {
      setFetchingInfo(true);
      const res = await api.get('/account/deletion-info');
      setDeletionInfo(res.data.data);
    } catch (error) {
      console.log('Error fetching deletion info:', error);
    } finally {
      setFetchingInfo(false);
    }
  };

  const handleContinue = () => {
    if (deletionInfo?.highestRole === 'Institution Owner' && !institutionAction) {
      setStep('institution-options');
    } else {
      setStep(2);
    }
  };

  const handleDelete = async () => {
    if (!password) {
      Alert.alert('Error', 'Password is required');
      return;
    }

    const expectedText = institutionAction === 'close' ? 'DELETE INSTITUTION' : 'DELETE';
    if (confirmText.trim() !== expectedText) {
      Alert.alert('Error', `Please type ${expectedText} exactly to confirm`);
      return;
    }

    try {
      setLoading(true);
      const res = await api.post('/account/delete', { password, institutionAction });
      if (res.data?.success) {
        Alert.alert('Success', res.data.data?.message || 'Your account has been deleted or scheduled for deletion.');
        onSuccess();
      }
    } catch (error: any) {
      console.log('Account deletion error:', error.response?.data || error.message);
      Alert.alert('Error', error.response?.data?.message || 'Failed to delete account');
    } finally {
      setLoading(false);
    }
  };

  const resetAndClose = () => {
    setStep(1);
    setPassword('');
    setConfirmText('');
    setInstitutionAction(undefined);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <KeyboardAvoidingView 
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.modalContainer}>
          <View style={styles.header}>
            <MaterialCommunityIcons name="alert-circle-outline" size={28} color="#d32f2f" />
            <Text style={styles.title}>Delete Account</Text>
          </View>

          {fetchingInfo ? (
            <View style={{ padding: 40, alignItems: 'center' }}>
               <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : step === 1 ? (
            <View>
              <Text style={styles.warningText}>
                Are you sure you want to delete your account?
              </Text>
              
              {deletionInfo?.highestRole === 'Student' && (
                <Text style={styles.detailsText}>
                  • Your account mainly contains personal learning data.{'\n'}
                  • Your account will be permanently removed after confirmation.{'\n'}
                  • Your completed academic records that belong to institutions may remain anonymized for institutional reporting.{'\n'}
                  • This action cannot be undone.
                </Text>
              )}

              {deletionInfo?.highestRole === 'Teacher' && (
                <Text style={styles.detailsText}>
                  • Your account manages educational resources used by students.{'\n'}
                  • Your account will be deactivated immediately.{'\n'}
                  • You will have {deletionInfo.recoveryDays} days to restore it.{'\n'}
                  • After {deletionInfo.recoveryDays} days, your account will be permanently deleted.{'\n'}
                  • Classes, resources, and tests will follow the ownership transfer policy.
                </Text>
              )}

              {deletionInfo?.highestRole === 'Institution Owner' && (
                <Text style={styles.detailsText}>
                  • You currently own an institution.{'\n'}
                  • Your institution can either be transferred to another administrator or scheduled for closure.{'\n'}
                  • If you choose to close the institution, it will enter a {deletionInfo.recoveryDays}-day recovery period before permanent deletion.{'\n'}
                  • During this period you may restore both your account and your institution.
                </Text>
              )}

              {deletionInfo?.highestRole === 'Platform Admin' && (
                <Text style={styles.detailsText}>
                  • You are a Platform Administrator.{'\n'}
                  • Mindovia must always have at least one active Platform Administrator.{'\n'}
                  • If you are the only one left, you must transfer administration before deleting your account.{'\n'}
                  • You have a {deletionInfo.recoveryDays}-day recovery period before permanent deletion.
                </Text>
              )}

              <View style={styles.actionRow}>
                <TouchableOpacity style={styles.cancelBtn} onPress={resetAndClose}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.continueBtn} onPress={handleContinue}>
                  <Text style={styles.continueBtnText}>Continue</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : step === 'institution-options' ? (
            <View>
              <Text style={styles.warningText}>
                You are the owner of {deletionInfo?.ownedInstitutions?.map((i:any) => i.name).join(', ') || 'an institution'}.
              </Text>
              <Text style={styles.detailsText}>
                Choose what you would like to do with the institution before deleting your account.
              </Text>
              
              <TouchableOpacity 
                style={[styles.optionCard, institutionAction === 'transfer' && styles.optionCardSelected]}
                onPress={() => setInstitutionAction('transfer')}
              >
                <Text style={styles.optionTitle}>Option 1: Transfer Ownership (Recommended)</Text>
                <Text style={styles.optionDesc}>Transfer the institution to another Institution Admin. The institution continues normally.</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.optionCard, institutionAction === 'close' && styles.optionCardSelected]}
                onPress={() => setInstitutionAction('close')}
              >
                <Text style={styles.optionTitle}>Option 2: Close Institution</Text>
                <Text style={styles.optionDesc}>This permanently closes the institution and removes access for all teachers and students. It enters a 30-day recovery period.</Text>
              </TouchableOpacity>

              <View style={styles.actionRow}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setStep(1)}>
                  <Text style={styles.cancelBtnText}>Back</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.continueBtn, !institutionAction && { opacity: 0.5 }]} 
                  onPress={() => {
                    if (institutionAction === 'transfer') {
                      Alert.alert('Transfer Required', 'Please close this modal and go to Institution Settings to transfer ownership first.');
                      resetAndClose();
                    } else if (institutionAction === 'close') {
                      setStep(2);
                    }
                  }}
                  disabled={!institutionAction}
                >
                  <Text style={styles.continueBtnText}>Continue</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View>
              <Text style={styles.warningText}>
                Final Confirmation
              </Text>
              <Text style={styles.detailsText}>
                Please enter your password and type <Text style={{fontWeight: 'bold', color: '#d32f2f'}}>DELETE {institutionAction === 'close' ? 'INSTITUTION' : ''}</Text> to confirm.
              </Text>

              <TextInput
                style={styles.input}
                placeholder="Password"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />

              <TextInput
                style={styles.input}
                placeholder={institutionAction === 'close' ? "Type DELETE INSTITUTION" : "Type DELETE"}
                value={confirmText}
                onChangeText={setConfirmText}
                autoCapitalize="characters"
              />

              <View style={styles.actionRow}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setStep(deletionInfo?.highestRole === 'Institution Owner' ? 'institution-options' : 1)} disabled={loading}>
                  <Text style={styles.cancelBtnText}>Back</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.deleteBtn, loading && { opacity: 0.7 }]} onPress={handleDelete} disabled={loading}>
                  {loading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.deleteBtnText}>Delete My Account</Text>}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderRadius: borderRadii.l,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    ...typography.h5,
    color: '#d32f2f',
    fontWeight: '800',
    marginLeft: 8,
  },
  warningText: {
    ...typography.body,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 12,
  },
  detailsText: {
    ...typography.body,
    color: colors.textSecondary,
    lineHeight: 22,
    marginBottom: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadii.m,
    padding: 12,
    marginBottom: 16,
    ...typography.body,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 8,
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: borderRadii.s,
    backgroundColor: '#f5f5f5',
    marginRight: 12,
  },
  cancelBtnText: {
    ...typography.body,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  continueBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: borderRadii.s,
    backgroundColor: colors.primary,
  },
  continueBtnText: {
    ...typography.body,
    fontWeight: '700',
    color: '#fff',
  },
  deleteBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: borderRadii.s,
    backgroundColor: '#d32f2f',
  },
  deleteBtnText: {
    ...typography.body,
    fontWeight: '700',
    color: '#fff',
  },
  optionCard: {
    padding: 16,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: borderRadii.m,
    marginBottom: 12,
  },
  optionCardSelected: {
    borderColor: colors.primary,
    backgroundColor: '#f0f4f8',
  },
  optionTitle: {
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  optionDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  }
});
