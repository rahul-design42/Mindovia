// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Switch, Modal, TextInput, ActivityIndicator, Image, Share, Linking, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { colors, typography, borderRadii, spacing } from '../../theme';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/common/Card';
import DeleteAccountModal from '../../components/profile/DeleteAccountModal';
import api from '../../services/api';

const ProfileHeader = ({ user, imageUploading }: { user: any, imageUploading?: boolean }) => {
  return (
    <View style={styles.headerContainer}>
      <View style={[styles.coverBanner, { justifyContent: 'center', alignItems: 'center', overflow: 'hidden' }]}>
        {imageUploading ? (
          <ActivityIndicator size="large" color="#fff" />
        ) : user?.preferences?.coverImage ? (
          <Image 
            source={{ uri: user.preferences.coverImage }} 
            style={{ width: '100%', height: '100%', position: 'absolute' }} 
            resizeMode="cover" 
          />
        ) : (
          <MaterialCommunityIcons name="image-outline" size={32} color="rgba(255,255,255,0.3)" />
        )}
      </View>
      
      <View style={styles.headerContent}>
        <View style={styles.profilePhotoContainer}>
          <View style={styles.profilePhoto}>
            {user?.avatar ? (
              <Image source={{ uri: user.avatar }} style={{ width: '100%', height: '100%', borderRadius: 37 }} />
            ) : (
              <Text style={styles.avatarText}>{user?.displayName?.charAt(0) || user?.name?.charAt(0) || 'U'}</Text>
            )}
          </View>
        </View>

        <View style={styles.nameRow}>
          <Text style={styles.displayName}>{user?.displayName || user?.name || 'User'}</Text>
          {user?.isVerified && (
            <MaterialCommunityIcons name="check-decagram" size={20} color="#1DA1F2" style={{ marginLeft: 4 }} />
          )}
        </View>
        <Text style={styles.username}>@{user?.username || 'user'}</Text>
      </View>
    </View>
  );
};

const SettingsGroup = ({ title, items, isDanger }: any) => (
  <View style={styles.settingsGroup}>
    {title && <Text style={[styles.settingsGroupTitle, isDanger && { color: '#d32f2f' }]}>{title}</Text>}
    <Card style={[styles.settingsCard, isDanger && { borderColor: '#ffebee', borderWidth: 1 }]}>
      {items.map((item: any, idx: number) => (
        <View key={idx}>
          <TouchableOpacity style={styles.settingsRow} onPress={item.onPress} disabled={!item.onPress && !item.onToggle}>
            <View style={{ flex: 1, paddingRight: 16 }}>
               <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                 <MaterialCommunityIcons name={item.icon} size={20} color={item.color || (isDanger ? '#d32f2f' : colors.textSecondary)} style={{ marginRight: 12 }} />
                 <Text style={[styles.settingsText, item.color && { color: item.color }, isDanger && { color: '#d32f2f' }]}>{item.label}</Text>
               </View>
               {item.type === 'value' && (
                 <Text style={[styles.settingsValue, { marginLeft: 32 }]}>{item.value || 'Not provided'}</Text>
               )}
            </View>
            
            {item.type === 'switch' ? (
              <Switch value={item.value} onValueChange={item.onToggle} trackColor={{ false: '#e0e0e0', true: colors.primary }} />
            ) : (
              (item.onPress || item.type === 'nav') && <MaterialCommunityIcons name={item.type === 'nav' ? 'chevron-right' : 'pencil-outline'} size={20} color={colors.textSecondary} />
            )}
          </TouchableOpacity>
          {idx < items.length - 1 && <View style={styles.divider} />}
        </View>
      ))}
    </Card>
  </View>
);

export default function ProfileScreen() {
  const { user, signOut, updateUser } = useAuth();
  const router = useRouter();

  const [darkMode, setDarkMode] = useState(user?.preferences?.theme === 'Dark');
  const [educatorProfile, setEducatorProfile] = useState<any>(null);

  useEffect(() => {
    if (['Teacher', 'Institution Admin', 'Platform Admin'].includes(user?.globalRole)) {
      api.get('/educator-profile/me').then(res => {
        if (res.data?.data) {
          setEducatorProfile(res.data.data);
        }
      }).catch(() => {});
    }
  }, [user]);

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [bioModalVisible, setBioModalVisible] = useState(false);
  const [tempBio, setTempBio] = useState('');
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  
  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast(null);
    }, 2500);
  };

  const [modalConfig, setModalConfig] = useState<any>({
    title: '',
    fields: [], 
    onSubmit: async () => {}
  });

  const openModal = (title: string, fields: any[], onSubmit: (values: any) => Promise<void>) => {
    setModalConfig({ title, fields, onSubmit });
    setModalVisible(true);
  };

  const closeModal = () => {
    setModalVisible(false);
    setModalLoading(false);
  };

  const handleModalSubmit = async () => {
    setModalLoading(true);
    const values = {};
    modalConfig.fields.forEach(f => values[f.name] = f.value);
    
    try {
      await modalConfig.onSubmit(values);
      closeModal();
    } catch (error) {
      console.error(error);
      Alert.alert('Error', error.response?.data?.message || 'Something went wrong');
      setModalLoading(false);
    }
  };

  const updateProfileField = async (field: string, value: string | boolean) => {
    const payload: any = {};
    if (['bio', 'theme', 'language', 'emailNotifs', 'pushNotifs', 'readReceipts'].includes(field)) {
      payload.preferences = { ...user?.preferences, [field]: value };
    } else {
      payload[field] = value;
    }

    const res = await api.put('/users/profile', payload);
    if (res.data?.success) {
      updateUser(res.data.data);
    }
  };

  const updateEducatorField = async (field: string, isArray: boolean = false) => {
    openModal(`Edit ${field.charAt(0).toUpperCase() + field.slice(1)}`, [
      { 
        name: field, 
        placeholder: isArray ? 'Comma separated' : `Your ${field}`, 
        value: isArray ? (educatorProfile?.[field] || []).join(', ') : (educatorProfile?.[field] || '')
      }
    ], async (values) => {
      const formData = new FormData();
      formData.append('professionalName', user?.displayName || user?.name || '');
      formData.append('title', educatorProfile?.title || 'Educator'); // Ensure required fields exist
      if (field === 'title') {
        formData.set('title', values[field]);
      }
      
      if (isArray) {
        formData.append(field, JSON.stringify(values[field].split(',').map((s:string) => s.trim()).filter(Boolean)));
      } else {
        if (field !== 'title') formData.append(field, values[field]);
      }
      
      const res = await api.post('/educator-profile', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      if (res.data?.success) {
        setEducatorProfile(res.data.data);
      }
    });
  };

  const uploadImage = async (field: 'avatar' | 'coverImage') => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: field === 'avatar' ? [1, 1] : [16, 9],
      quality: 0.5,
    });

    if (!result.canceled && result.assets[0].uri) {
      setImageUploading(true);
      try {
        const formData = new FormData();
        const uri = result.assets[0].uri;
        const filename = uri.split('/').pop() || 'image.jpg';
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : `image`;
        
        formData.append(field, { uri, name: filename, type } as any);
        formData.append('preferences', JSON.stringify(user?.preferences || {}));

        const res = await api.put('/users/profile', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        
        if (res.data?.success) {
          updateUser(res.data.data);
          showToast('Image updated successfully');
        }
      } catch (error: any) {
        Alert.alert('Error', error.response?.data?.message || 'Failed to upload image');
      } finally {
        setImageUploading(false);
      }
    }
  };

  const handleShare = async (title: string, path: string) => {
    try {
      const url = `myapp://${path}`;
      await Share.share({ message: `Check this out on our app!\n\n${title}\n${url}` });
    } catch (error) {
      console.error(error);
    }
  };

  const handleEditFullName = () => {
    openModal('Edit Full Name', [
      { name: 'displayName', placeholder: 'Full Name', value: user?.displayName || user?.name || '' }
    ], async (values) => {
      await updateProfileField('displayName', values.displayName);
    });
  };

  const handleVerifyEmail = () => {
    Alert.alert(
      'Verify Email',
      'We will send a verification code to your email.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Send Code', 
          onPress: async () => {
            try {
              await api.post('/auth/send-otp', { email: user?.email });
              openModal('Enter Verification Code', [
                { name: 'otp', placeholder: '6-digit code', value: '' }
              ], async (values) => {
                const res = await api.post('/auth/verify-otp', { email: user?.email, otp: values.otp });
                if (res.data?.success) {
                  showToast('Email verified successfully!');
                  updateUser({ ...user, isEmailVerified: true });
                }
              });
            } catch (err: any) {
              Alert.alert('Error', err.response?.data?.message || 'Failed to send OTP');
            }
          }
        }
      ]
    );
  };

  const handleEditBio = () => {
    setTempBio(user?.preferences?.bio || '');
    setBioModalVisible(true);
  };

  const handleAddResearchPaper = () => {
    openModal('Add Research Paper', [
      { name: 'title', placeholder: 'Paper Title (e.g. AI in Education)', value: '' },
      { name: 'date', placeholder: 'Publication Date (e.g. Oct 2023)', value: '' },
      { name: 'link', placeholder: 'Link to Paper (Optional)', value: '' }
    ], async (values) => {
      if (!values.title || !values.date) {
        Alert.alert('Error', 'Title and Date are required');
        throw new Error('Validation failed');
      }
      const formData = new FormData();
      formData.append('professionalName', user?.displayName || user?.name || '');
      formData.append('title', educatorProfile?.title || 'Educator');
      
      const currentPapers = educatorProfile?.researchPapers || [];
      const newPapers = [...currentPapers, { title: values.title, date: values.date, link: values.link }];
      formData.append('researchPapers', JSON.stringify(newPapers));
      
      const res = await api.post('/educator-profile', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      if (res.data?.success) {
        setEducatorProfile(res.data.data);
      }
    });
  };

  const saveBio = async () => {
    setModalLoading(true);
    await updateProfileField('bio', tempBio);
    setModalLoading(false);
    setBioModalVisible(false);
  };

  const handleChangePassword = () => {
    openModal('Change Password', [
      { name: 'oldPassword', placeholder: 'Current Password', value: '', secure: true },
      { name: 'newPassword', placeholder: 'New Password', value: '', secure: true }
    ], async (values) => {
      const res = await api.put('/users/password', {
        oldPassword: values.oldPassword,
        newPassword: values.newPassword
      });
      if (res.data?.success) {
        showToast('Password updated successfully');
      }
    });
  };

  const handleDeleteAccount = () => {
    setDeleteModalVisible(true);
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: async () => {
        try { await api.post('/auth/logout'); } catch (e) {}
        await signOut();
        router.replace('/login');
      } },
    ]);
  };

  const handleLogoutOtherDevices = async () => {
    try {
      const res = await api.post('/auth/logout-others');
      if (res.data?.success) {
        showToast('Logged out of all other active sessions.');
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to logout other devices');
    }
  };

  const renderStats = () => {
    return (
      <View style={styles.sectionContainer}>
        <Text style={styles.sectionTitle}>Personal Stats</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statBox}><Text style={styles.statValue}>{user?.stats?.testsAttempted || 0}</Text><Text style={styles.statLabel}>Tests Attempted</Text></View>
          <View style={styles.statBox}><Text style={styles.statValue}>{user?.stats?.avgScore || 0}%</Text><Text style={styles.statLabel}>Avg. Score</Text></View>
          <View style={styles.statBox}><Text style={styles.statValue}>{user?.streak || 0}</Text><Text style={styles.statLabel}>Day Streak</Text></View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView bounces={false} contentContainerStyle={styles.scrollContent}>
        <ProfileHeader user={user} />
        
        <View style={styles.mainContent}>
          {renderStats()}

          {['Teacher', 'Institution Admin', 'Platform Admin'].includes(user?.globalRole) && (
            <SettingsGroup 
              title="Professional Identity"
              items={[
                { label: 'Title', icon: 'briefcase-outline', type: 'value', value: educatorProfile?.title || 'Not Set', onPress: () => updateEducatorField('title') },
                { label: 'Tagline', icon: 'format-quote-open', type: 'value', value: educatorProfile?.tagline || 'Not Set', onPress: () => updateEducatorField('tagline') },
                { label: 'Domains', icon: 'book-outline', type: 'value', value: educatorProfile?.subjects?.length ? educatorProfile.subjects.join(', ') : 'Not Set', onPress: () => updateEducatorField('subjects', true) },
                { label: 'Expertise', icon: 'star-outline', type: 'value', value: educatorProfile?.expertise?.length ? educatorProfile.expertise.join(', ') : 'Not Set', onPress: () => updateEducatorField('expertise', true) },
                { label: 'Languages', icon: 'translate', type: 'value', value: educatorProfile?.languages?.length ? educatorProfile.languages.join(', ') : 'Not Set', onPress: () => updateEducatorField('languages', true) },
                { label: 'Research Papers', icon: 'file-document-outline', type: 'value', value: educatorProfile?.researchPapers?.length ? `${educatorProfile.researchPapers.length} Added` : 'Not Set', onPress: handleAddResearchPaper },
              ]}
            />
          )}

          <SettingsGroup 
            title="Account"
            items={[
              { label: 'Edit Full Name', icon: 'card-account-details-outline', type: 'value', value: user?.displayName || user?.name, onPress: handleEditFullName },
              { label: 'Bio / Description', icon: 'text-account', type: 'value', value: user?.preferences?.bio, onPress: handleEditBio },
              { 
                label: 'Email', 
                icon: 'email-outline', 
                type: 'value', 
                value: `${user?.email} ${user?.isEmailVerified ? '(Verified)' : '(Unverified)'}`, 
                onPress: user?.isEmailVerified ? undefined : handleVerifyEmail 
              },
              { label: 'Update Profile Picture', icon: 'camera-outline', type: 'nav', onPress: () => uploadImage('avatar') },
              { label: 'Update Cover Image', icon: 'image-edit-outline', type: 'nav', onPress: () => uploadImage('coverImage') },
            ]}
          />

          <SettingsGroup 
            title="Security"
            items={[
              { label: 'Change Password', icon: 'lock-reset', type: 'nav', onPress: handleChangePassword },
              { label: 'Two-Factor Authentication', icon: 'shield-check-outline', type: 'value', value: 'Disabled', onPress: () => Alert.alert('Notice', '2FA requires email verification setup first.') },
              { label: 'Active Sessions', icon: 'devices', type: 'nav', onPress: () => Alert.alert('Sessions', '1 Active Session on this device.') },
              { label: 'Login Devices', icon: 'cellphone-link', type: 'nav', onPress: () => Alert.alert('Devices', 'Current Device') },
              { label: 'Logout from Other Devices', icon: 'logout-variant', type: 'nav', onPress: handleLogoutOtherDevices },
            ]}
          />

          <SettingsGroup 
            title="Help & Support"
            items={[
              { label: 'Help Center', icon: 'help-circle-outline', type: 'nav', onPress: () => Alert.alert('Support', 'Contact us at support@myapp.com') },
              { label: 'Contact Support', icon: 'headset', type: 'nav', onPress: () => Linking.openURL('mailto:support@myapp.com') },
              { label: 'Report a Bug', icon: 'bug-outline', type: 'nav', onPress: () => Linking.openURL('mailto:bugs@myapp.com') },
            ]}
          />

          <SettingsGroup 
            title="Danger Zone"
            isDanger={true}
            items={[
              { label: 'Sign Out', icon: 'logout', type: 'nav', onPress: handleLogout },
              { label: 'Delete Account', icon: 'delete-outline', type: 'nav', onPress: handleDeleteAccount }
            ]}
          />
          
        </View>
      </ScrollView>

      {/* Input Modal */}
      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{modalConfig.title}</Text>
            
            {modalConfig.fields.map((field: any, idx: number) => (
              <TextInput
                key={idx}
                style={styles.modalInput}
                placeholder={field.placeholder}
                value={field.value}
                secureTextEntry={field.secure}
                autoCapitalize={field.secure ? 'none' : 'sentences'}
                onChangeText={(text) => {
                  const newFields = [...modalConfig.fields];
                  newFields[idx].value = text;
                  setModalConfig({ ...modalConfig, fields: newFields });
                }}
              />
            ))}

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={closeModal} disabled={modalLoading}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalSubmitBtn} onPress={handleModalSubmit} disabled={modalLoading}>
                {modalLoading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.modalSubmitText}>Save</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Full Screen Bio Modal */}
      <Modal visible={bioModalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.fullScreenModalContainer}>
          <View style={styles.fullScreenModalHeader}>
            <TouchableOpacity onPress={() => setBioModalVisible(false)} style={styles.fullScreenModalHeaderBtn}>
              <Text style={styles.fullScreenModalCancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.fullScreenModalTitle}>Edit Bio</Text>
            <TouchableOpacity onPress={saveBio} style={styles.fullScreenModalHeaderBtn} disabled={modalLoading}>
              {modalLoading ? <ActivityIndicator color={colors.primary} size="small" /> : <Text style={styles.fullScreenModalSave}>Save</Text>}
            </TouchableOpacity>
          </View>
          <View style={{ padding: spacing.l, flex: 1 }}>
             <Text style={styles.fullScreenModalLabel}>About You</Text>
             <TextInput
               style={styles.fullScreenModalInput}
               multiline
               autoFocus
               placeholder="Write a little bit about yourself, your goals, or your teaching philosophy..."
               value={tempBio}
               onChangeText={setTempBio}
               textAlignVertical="top"
             />
          </View>
        </View>
      </Modal>

      <DeleteAccountModal 
        visible={deleteModalVisible} 
        user={user}
        onClose={() => setDeleteModalVisible(false)} 
        onSuccess={async () => {
          setDeleteModalVisible(false);
          await signOut();
          router.replace('/login');
        }} 
      />

      {toast && (
        <View style={styles.toastContainer}>
          <MaterialCommunityIcons name="check-circle" size={20} color="#4ade80" style={{ marginRight: 8 }} />
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f4f6f8',
  },
  scrollContent: {
    paddingBottom: spacing.xxl * 2,
  },
  headerContainer: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: spacing.l,
  },
  coverBanner: {
    height: 120,
    backgroundColor: colors.primaryDark,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerContent: {
    paddingHorizontal: spacing.l,
    alignItems: 'center',
    marginTop: -40,
  },
  profilePhotoContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#ffffff',
    padding: 3,
    marginBottom: spacing.s,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  profilePhoto: {
    flex: 1,
    borderRadius: 37,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 32,
    fontWeight: '800',
    color: '#ffffff',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
    marginTop: 8,
  },
  displayName: {
    ...typography.h4,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  username: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.s,
  },
  mainContent: {
    padding: spacing.m,
  },
  sectionContainer: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    ...typography.h6,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.m,
    marginLeft: spacing.xs,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statBox: {
    width: '31%',
    backgroundColor: '#ffffff',
    borderRadius: borderRadii.m,
    padding: spacing.s,
    marginBottom: spacing.m,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  statValue: {
    ...typography.h4,
    fontWeight: '800',
    color: colors.primary,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  settingsGroup: {
    marginBottom: spacing.xl,
  },
  settingsGroupTitle: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    marginBottom: spacing.s,
    marginLeft: spacing.xs,
  },
  settingsCard: {
    padding: 0,
    overflow: 'hidden',
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.m,
    backgroundColor: '#ffffff',
  },
  settingsText: {
    flex: 1,
    ...typography.body,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  settingsValue: {
    ...typography.body,
    color: colors.primaryDark,
    fontWeight: '700',
    marginTop: 4,
    textAlign: 'left'
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginLeft: 52,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.l,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: borderRadii.l,
    padding: spacing.xl,
    width: '100%',
    maxWidth: 400,
  },
  modalTitle: {
    ...typography.h5,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.l,
    textAlign: 'center',
  },
  modalInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadii.m,
    padding: spacing.m,
    marginBottom: spacing.m,
    ...typography.body,
    color: colors.textPrimary,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: spacing.s,
  },
  modalCancelBtn: {
    padding: spacing.m,
    marginRight: spacing.s,
  },
  modalCancelText: {
    ...typography.body,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  modalSubmitBtn: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.m,
    paddingHorizontal: spacing.xl,
    borderRadius: borderRadii.m,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 100,
  },
  modalSubmitText: {
    ...typography.body,
    fontWeight: '700',
    color: '#fff',
  },
  fullScreenModalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  fullScreenModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingBottom: spacing.m,
    paddingHorizontal: spacing.l,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: '#fff'
  },
  fullScreenModalHeaderBtn: {
    padding: spacing.xs,
    minWidth: 60,
    alignItems: 'center'
  },
  fullScreenModalCancel: {
    ...typography.body,
    color: colors.textSecondary,
    fontWeight: '600'
  },
  fullScreenModalSave: {
    ...typography.body,
    color: colors.primary,
    fontWeight: '800'
  },
  fullScreenModalTitle: {
    ...typography.h5,
    fontWeight: '800',
    color: colors.textPrimary
  },
  fullScreenModalLabel: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: spacing.s,
    textTransform: 'uppercase'
  },
  fullScreenModalInput: {
    ...typography.body,
    color: colors.textPrimary,
    fontSize: 16,
    lineHeight: 24,
    height: 300,
  },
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
