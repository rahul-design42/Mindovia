// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Image, Modal, TextInput, Switch, Alert, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Clipboard from 'expo-clipboard';
import { colors, typography, borderRadii, spacing } from '../../theme';
import api from '../../services/api';

const PremiumSettingRow = ({ icon, label, value, type, onToggle, onEdit, description }: any) => (
  <View style={styles.premiumSettingRow}>
    <View style={styles.premiumSettingIconBox}>
      <MaterialCommunityIcons name={icon} size={22} color={colors.primary} />
    </View>
    <View style={styles.premiumSettingTextContainer}>
      <Text style={styles.premiumSettingLabel}>{label}</Text>
      {type !== 'switch' && type !== 'action' && type !== 'copy' && <Text style={styles.premiumSettingValue} numberOfLines={1}>{value || 'Not specified'}</Text>}
      {(type === 'action' || type === 'copy') && value && <Text style={styles.premiumSettingValue}>{value}</Text>}
      {description && <Text style={styles.settingDescription}>{description}</Text>}
    </View>
    {type === 'switch' ? (
      <Switch value={value === 'Require Approval' || value === true || value === 'Active'} onValueChange={onToggle} trackColor={{ false: '#e0e0e0', true: colors.primary }} />
    ) : (
      <TouchableOpacity onPress={onEdit} style={styles.pencilBtn}>
         <MaterialCommunityIcons name={type === 'action' ? "chevron-right" : type === 'copy' ? "content-copy" : "pencil-outline"} size={20} color={colors.textSecondary} />
      </TouchableOpacity>
    )}
  </View>
);

export default function InstitutionSettingsScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [space, setSpace] = useState<any>(null);
  
  const [editField, setEditField] = useState<{key: string, label: string, value: string, group?: string} | null>(null);
  const [passwordConfirmModal, setPasswordConfirmModal] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [pendingAction, setPendingAction] = useState<any>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState('General');
  const tabs = ['General', 'Invitations', 'Join Policies', 'Teacher Permissions', 'Student Policies', 'Ownership', 'Danger Zone'];

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const myInstRes = await api.get('/institutions/mine');
      if (myInstRes.data?.data) {
        setSpace(myInstRes.data.data);
      }
    } catch (error: any) {
      console.error('Error fetching settings:', error);
      Alert.alert('Error', 'Failed to load institution settings.');
    } finally {
      setLoading(false);
    }
  };

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast(null);
    }, 2500);
  };

  const pickAndUploadImage = async (field: 'logo' | 'banner') => {
      if (!space) return;
      const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
          try {
              setLoading(true);
              const formData = new FormData();
              const uri = result.assets[0].uri;
              const filename = uri.split('/').pop() || 'image.jpg';
              const match = /\.(\w+)$/.exec(filename);
              const type = match ? `image/${match[1]}` : `image`;
              
              // @ts-ignore
              formData.append(field, {
                  uri: Platform.OS === 'ios' ? uri.replace('file://', '') : uri,
                  type: type,
                  name: filename
              });

              await api.patch(`/institutions/${space._id}`, formData, {
                  headers: { 'Content-Type': 'multipart/form-data' }
              });
              await fetchData();
              Alert.alert('Success', `${field === 'logo' ? 'Logo' : 'Cover image'} updated successfully`);
          } catch (e: any) {
              Alert.alert('Error', e.response?.data?.message || 'Failed to upload image');
          } finally {
              setLoading(false);
          }
      }
  };

  const saveEditField = async () => {
      if(!space || !editField) return;
      try {
          let payload: any = {};
          if (editField.group) {
              payload[editField.group] = {
                  ...space[editField.group],
                  [editField.key]: editField.value
              };
          } else {
              payload[editField.key] = editField.value;
          }
          await api.patch(`/institutions/${space._id}/settings`, payload);
          setEditField(null);
          fetchData();
      } catch (e: any) {
          Alert.alert('Error', e.response?.data?.message || 'Failed to update setting');
      }
  };

  const toggleNestedSetting = async (group: string, key: string, val: boolean | string) => {
      if(!space) return;
      try {
          const payload = { [group]: { ...space[group], [key]: val } };
          await api.patch(`/institutions/${space._id}/settings`, payload);
          fetchData();
      } catch (e) {}
  };

  const togglePolicy = async (type: 'studentJoining' | 'teacherJoining', val: boolean) => {
      if(!space) return;
      try {
          const settingVal = val ? 'Require Approval' : 'Auto Approve';
          await toggleNestedSetting('settings', type, settingVal);
      } catch (e) {}
  };

  const togglePermission = async (type: string, val: boolean) => {
      if(!space) return;
      await toggleNestedSetting('settings', 'teacherPermissions', { ...space.settings?.teacherPermissions, [type]: val });
      fetchData(); // nested update might require manual refresh or careful state merging above
  };

  const toggleStudentPolicy = async (type: string, val: boolean) => {
      if(!space) return;
      await toggleNestedSetting('settings', 'studentPolicies', { ...space.settings?.studentPolicies, [type]: val });
      fetchData();
  };

  const handleActionWithPassword = (actionFn: () => void) => {
      setPendingAction(() => actionFn);
      setPasswordConfirmModal(true);
  };

  const executePendingAction = () => {
      if (pendingAction) {
          pendingAction(passwordInput);
          setPasswordConfirmModal(false);
          setPasswordInput('');
          setPendingAction(null);
      }
  };

  const toggleCodeStatus = async (status: boolean) => {
      if(!space) return;
      try {
          await api.patch(`/institutions/${space._id}/invitation/status`, { status: status ? 'Active' : 'Disabled' });
          fetchData();
      } catch (e) {}
  };

  const submitTransferOwnership = async (newOwnerId: string, password: string) => {
      if(!space) return;
      try {
          await api.post(`/institutions/${space._id}/ownership/transfer`, { newOwnerId, passwordConfirm: password });
          Alert.alert('Success', 'Ownership transferred.');
          router.replace('/learning');
      } catch (e: any) {
          Alert.alert('Error', e.response?.data?.message || 'Failed to transfer ownership');
      }
  };

  if (loading || !space) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const renderGeneral = () => (
      <View style={styles.tabContent}>
          <Text style={styles.sectionTitle}>Identity</Text>
          <View style={styles.premiumCard}>
              <PremiumSettingRow icon="format-title" label="Institution Name" value={space.name} onEdit={() => setEditField({key: 'name', label: 'Institution Name', value: space.name})} />
              <PremiumSettingRow icon="camera" label="Logo Image" value={space.logo ? 'Uploaded' : 'Not specified'} type="action" onEdit={() => pickAndUploadImage('logo')} />
              <PremiumSettingRow icon="image-area" label="Cover Page" value={space.banner ? 'Uploaded' : 'Not specified'} type="action" onEdit={() => pickAndUploadImage('banner')} />
              <PremiumSettingRow icon="text-box-outline" label="Description" value={space.description} onEdit={() => setEditField({key: 'description', label: 'Description', value: space.description})} />
              <PremiumSettingRow icon="link" label="Website URL" value={space.website} onEdit={() => setEditField({key: 'website', label: 'Website URL', value: space.website})} />
              <PremiumSettingRow icon="map-marker" label="Address" value={space.address} onEdit={() => setEditField({key: 'address', label: 'Address', value: space.address})} />
          </View>
      </View>
  );

  const renderInvitations = () => (
      <View style={styles.tabContent}>
          <Text style={styles.sectionTitle}>Invitation Codes</Text>
          <View style={styles.premiumCard}>
              <PremiumSettingRow 
                  icon="shield-lock"
                  label="Global Code Status" 
                  description="Enable or disable all invite codes instantly"
                  value={space.joinCodeStatus === 'Active'} 
                  type="switch" 
                  onToggle={(v: boolean) => toggleCodeStatus(v)} 
              />
              <PremiumSettingRow 
                  icon="ticket-account"
                  label="Student Code" 
                  value={space.studentJoinCode} 
                  type="copy" 
                  onEdit={async () => {
                      if (space.studentJoinCode) {
                          await Clipboard.setStringAsync(space.studentJoinCode);
                          showToast('Student code copied to clipboard');
                      }
                  }} 
              />
              <PremiumSettingRow 
                  icon="ticket-account"
                  label="Teacher Code" 
                  value={space.teacherJoinCode} 
                  type="copy" 
                  onEdit={async () => {
                      if (space.teacherJoinCode) {
                          await Clipboard.setStringAsync(space.teacherJoinCode);
                          showToast('Teacher code copied to clipboard');
                      }
                  }} 
              />
          </View>
      </View>
  );

  const renderJoinPolicies = () => (
      <View style={styles.tabContent}>
          <Text style={styles.sectionTitle}>Access & Join Policies</Text>
          <View style={styles.premiumCard}>
              <PremiumSettingRow 
                  icon="account-school"
                  label="Student Join Policy" 
                  description="Require admin approval when students use join codes"
                  value={space.settings?.studentJoining === 'Require Approval'} 
                  type="switch" 
                  onToggle={(v: boolean) => togglePolicy('studentJoining', v)} 
              />
              <PremiumSettingRow 
                  icon="human-male-board"
                  label="Teacher Join Policy" 
                  description="Require admin approval when teachers use join codes"
                  value={space.settings?.teacherJoining === 'Require Approval'} 
                  type="switch" 
                  onToggle={(v: boolean) => togglePolicy('teacherJoining', v)} 
              />
          </View>
      </View>
  );

  const renderTeacherPermissions = () => (
      <View style={styles.tabContent}>
          <Text style={styles.sectionTitle}>Global Teacher Permissions</Text>
          <View style={styles.premiumCard}>
              <PremiumSettingRow icon="google-classroom" label="Create Classes" value={space.settings?.teacherPermissions?.createClasses !== false} type="switch" onToggle={(v: boolean) => togglePermission('createClasses', v)} />
              <PremiumSettingRow icon="pencil-box" label="Edit Classes" value={space.settings?.teacherPermissions?.editClasses !== false} type="switch" onToggle={(v: boolean) => togglePermission('editClasses', v)} />
              <PremiumSettingRow icon="book-open-variant" label="Create Subjects" value={space.settings?.teacherPermissions?.createSubjects !== false} type="switch" onToggle={(v: boolean) => togglePermission('createSubjects', v)} />
              <PremiumSettingRow icon="file-document-edit" label="Create Tests" value={space.settings?.teacherPermissions?.createTests !== false} type="switch" onToggle={(v: boolean) => togglePermission('createTests', v)} />
              <PremiumSettingRow icon="upload" label="Upload Resources" value={space.settings?.teacherPermissions?.uploadResources !== false} type="switch" onToggle={(v: boolean) => togglePermission('uploadResources', v)} />
              <PremiumSettingRow icon="bullhorn" label="Create Announcements" value={space.settings?.teacherPermissions?.createAnnouncements !== false} type="switch" onToggle={(v: boolean) => togglePermission('createAnnouncements', v)} />
              <PremiumSettingRow icon="chart-box" label="View Global Analytics" value={space.settings?.teacherPermissions?.viewAnalytics !== false} type="switch" onToggle={(v: boolean) => togglePermission('viewAnalytics', v)} />
          </View>
      </View>
  );

  const renderStudentPolicies = () => (
      <View style={styles.tabContent}>
          <Text style={styles.sectionTitle}>Student Policies</Text>
          <View style={styles.premiumCard}>
              <PremiumSettingRow icon="upload-box" label="Upload Personal Exams" value={space.settings?.studentPolicies?.uploadPersonalExams !== false} type="switch" onToggle={(v: boolean) => toggleStudentPolicy('uploadPersonalExams', v)} />
              <PremiumSettingRow icon="download-box" label="Download Resources" value={space.settings?.studentPolicies?.downloadResources !== false} type="switch" onToggle={(v: boolean) => toggleStudentPolicy('downloadResources', v)} />
              <PremiumSettingRow icon="trophy" label="View Leaderboard" value={space.settings?.studentPolicies?.viewLeaderboard !== false} type="switch" onToggle={(v: boolean) => toggleStudentPolicy('viewLeaderboard', v)} />
              <PremiumSettingRow icon="history" label="Access Previous Year Papers" value={space.settings?.studentPolicies?.accessPreviousYearPapers !== false} type="switch" onToggle={(v: boolean) => toggleStudentPolicy('accessPreviousYearPapers', v)} />
          </View>
      </View>
  );

  const renderOwnership = () => (
      <View style={styles.tabContent}>
          <Text style={styles.sectionTitle}>Ownership</Text>
          <View style={styles.premiumCard}>
              <Text style={{...typography.body, color: colors.textSecondary, marginBottom: spacing.l}}>
                  Transferring ownership will instantly remove your Owner privileges and assign them to the specified user ID.
              </Text>
              <TouchableOpacity style={styles.btnOutline} onPress={() => setEditField({ key: 'transfer_ownership', label: 'Enter New Owner User ID', value: '' })}>
                  <Text style={styles.btnOutlineText}>Transfer Ownership</Text>
              </TouchableOpacity>
          </View>
      </View>
  );

  const renderDangerZone = () => (
      <View style={styles.tabContent}>
          <Text style={[styles.sectionTitle, {color: '#d32f2f'}]}>Danger Zone</Text>
          <View style={[styles.premiumCard, {borderColor: '#ffebee', borderWidth: 2}]}>
              <MaterialCommunityIcons name="alert" size={32} color="#d32f2f" style={{marginBottom: 12}} />
              <Text style={{...typography.h6, color: colors.textPrimary, marginBottom: 8}}>Delete Institution</Text>
              <Text style={{...typography.body, color: colors.textSecondary, marginBottom: spacing.l, lineHeight: 22}}>
                  Permanently delete this institution, all classes, records, and memberships. This action cannot be undone.
              </Text>
              <TouchableOpacity 
                  style={[styles.btnSolid, {backgroundColor: '#d32f2f', alignSelf: 'flex-start'}]}
                  onPress={() => Alert.alert('Action Disabled', 'Institution deletion is currently restricted.')}
              >
                  <Text style={styles.btnSolidText}>Delete Institution</Text>
              </TouchableOpacity>
          </View>
      </View>
  );

  const renderContent = () => {
      switch(activeTab) {
          case 'General': return renderGeneral();
          case 'Invitations': return renderInvitations();
          case 'Join Policies': return renderJoinPolicies();
          case 'Teacher Permissions': return renderTeacherPermissions();
          case 'Student Policies': return renderStudentPolicies();
          case 'Ownership': return renderOwnership();
          case 'Danger Zone': return renderDangerZone();
          default: return null;
      }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>Institution Settings</Text>
      </View>

      <View style={styles.tabBarWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabBarScroll}>
          {tabs.map(tab => (
            <TouchableOpacity key={tab} style={[styles.premiumTabItem, activeTab === tab && styles.premiumTabItemActive]} onPress={() => setActiveTab(tab)}>
              <Text style={[styles.premiumTabText, activeTab === tab && styles.premiumTabTextActive, tab === 'Danger Zone' && {color: '#d32f2f'}]}>{tab}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView style={styles.contentArea}>
        {renderContent()}
      </ScrollView>

      {/* Dynamic Edit Modal */}
      <Modal visible={!!editField} transparent animationType="slide">
          <View style={styles.modalOverlay}>
              <View style={styles.modalContent}>
                  <View style={styles.modalHeader}>
                      <Text style={styles.modalTitle}>Edit {editField?.label}</Text>
                      <TouchableOpacity onPress={() => setEditField(null)}><MaterialCommunityIcons name="close" size={24} color={colors.textSecondary} /></TouchableOpacity>
                  </View>
                  
                  {editField?.key === 'transfer_ownership' ? (
                      <>
                          <TextInput style={styles.input} placeholder="New Owner User ID" value={editField.value} onChangeText={t => setEditField({...editField, value: t})} />
                          <TouchableOpacity 
                              onPress={() => {
                                  setEditField(null);
                                  handleActionWithPassword(() => submitTransferOwnership(editField.value, passwordInput));
                              }} 
                              style={[styles.btnSolid, {marginTop: 16}]}
                          >
                              <Text style={styles.btnSolidText}>Continue</Text>
                          </TouchableOpacity>
                      </>
                  ) : (
                      <>
                          <TextInput 
                              style={[styles.input, (editField?.key === 'description' || editField?.key === 'address') && { minHeight: 100, textAlignVertical: 'top' }]} 
                              placeholder={editField?.label} 
                              value={editField?.value} 
                              onChangeText={t => setEditField(prev => prev ? {...prev, value: t} : prev)} 
                              multiline={editField?.key === 'description' || editField?.key === 'address'}
                              numberOfLines={(editField?.key === 'description' || editField?.key === 'address') ? 4 : 1}
                          />
                          <TouchableOpacity onPress={saveEditField} style={[styles.btnSolid, {marginTop: 16}]}>
                              <Text style={styles.btnSolidText}>Save Changes</Text>
                          </TouchableOpacity>
                      </>
                  )}
              </View>
          </View>
      </Modal>

      {/* Password Confirm Modal */}
      <Modal visible={passwordConfirmModal} transparent animationType="fade">
          <View style={styles.modalOverlay}>
              <View style={styles.modalContent}>
                  <Text style={[styles.modalTitle, {color: '#d32f2f'}]}>Security Confirmation</Text>
                  <Text style={{marginBottom: 16, color: colors.textSecondary, lineHeight: 20}}>Please enter your password to confirm this sensitive action.</Text>
                  <TextInput style={styles.input} placeholder="Password" secureTextEntry value={passwordInput} onChangeText={setPasswordInput} />
                  <View style={{flexDirection: 'row', justifyContent: 'flex-end', marginTop: 16}}>
                      <TouchableOpacity onPress={() => setPasswordConfirmModal(false)} style={{padding: 12, marginRight: 8}}><Text style={{color: colors.textSecondary, fontWeight: '600'}}>Cancel</Text></TouchableOpacity>
                      <TouchableOpacity onPress={executePendingAction} style={[styles.btnSolid, {backgroundColor: '#d32f2f'}]}><Text style={styles.btnSolidText}>Confirm</Text></TouchableOpacity>
                  </View>
              </View>
          </View>
      </Modal>

      {toast && (
        <View style={styles.toastContainer}>
          <MaterialCommunityIcons name="check-circle" size={20} color="#4caf50" style={{ marginRight: 8 }} />
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 60, paddingHorizontal: spacing.m, paddingBottom: spacing.s, backgroundColor: '#ffffff', zIndex: 11 },
  backBtn: { padding: spacing.xs, marginRight: spacing.s },
  headerTitle: { ...typography.h5, fontWeight: '800', color: colors.textPrimary, flex: 1 },
  
  tabBarWrapper: { backgroundColor: '#ffffff', elevation: 4, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.05, shadowRadius: 3, zIndex: 10 },
  tabBarScroll: { paddingHorizontal: spacing.m },
  premiumTabItem: { paddingVertical: 16, paddingHorizontal: 16, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  premiumTabItemActive: { borderBottomColor: colors.primary },
  premiumTabText: { ...typography.body, fontWeight: '600', color: colors.textSecondary },
  premiumTabTextActive: { color: colors.primary, fontWeight: '700' },
  
  contentArea: { flex: 1 },
  tabContent: { padding: spacing.l, paddingBottom: 100 },
  sectionTitle: { ...typography.h6, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.m, letterSpacing: 0.3 },
  
  premiumCard: { backgroundColor: '#fff', borderRadius: borderRadii.l, padding: spacing.m, marginBottom: spacing.l, overflow: 'hidden', borderWidth: 1, borderColor: '#e0e0e0' },
  premiumSettingRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  premiumSettingIconBox: { width: 40, height: 40, borderRadius: 8, backgroundColor: '#f5f7fa', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  premiumSettingTextContainer: { flex: 1, paddingRight: 16 },
  premiumSettingLabel: { fontSize: 14, fontWeight: '700', color: colors.textPrimary, marginBottom: 2 },
  premiumSettingValue: { fontSize: 13, color: colors.textSecondary },
  settingDescription: { fontSize: 11, color: colors.textTertiary, marginTop: 2 },
  pencilBtn: { padding: 8, backgroundColor: '#f8f9fa', borderRadius: 8 },

  btnSolid: { backgroundColor: colors.primary, paddingVertical: 14, paddingHorizontal: 24, borderRadius: borderRadii.m, alignItems: 'center', justifyContent: 'center' },
  btnSolidText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  btnOutline: { backgroundColor: 'transparent', borderWidth: 2, borderColor: colors.border, paddingVertical: 14, paddingHorizontal: 24, borderRadius: borderRadii.m, alignItems: 'center', justifyContent: 'center' },
  btnOutlineText: { color: colors.textSecondary, fontSize: 15, fontWeight: '700' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: spacing.l },
  modalContent: { backgroundColor: '#fff', borderRadius: 24, padding: 24 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { ...typography.h5, fontWeight: '800', color: colors.textPrimary },
  input: { backgroundColor: '#f5f7fa', borderWidth: 1, borderColor: 'transparent', borderRadius: borderRadii.m, padding: 16, marginBottom: 12, fontSize: 15, color: colors.textPrimary },

  toastContainer: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 50 : 30,
    alignSelf: 'center',
    backgroundColor: '#333',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    zIndex: 1000,
  },
  toastText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  }
});
