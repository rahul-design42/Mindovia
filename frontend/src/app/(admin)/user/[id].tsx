import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, Linking, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import api from '../../../services/api';
import { borderRadii, colors, shadows, typography } from '../../../theme';

export default function AdminUserDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();

  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Role Modal states
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [selectedRole, setSelectedRole] = useState<string>('');

  // Password Modal states
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [updatingRole, setUpdatingRole] = useState(false);

  const [selectionKey, setSelectionKey] = useState(0);
  const handleTapWhitespace = () => {
    setSelectionKey(prev => prev + 1);
    Keyboard.dismiss();
  };

  useEffect(() => {
    fetchUser();
  }, [id]);

  const fetchUser = async () => {
    try {
      const res = await api.get(`/users/admin/${id}`);
      setUser(res.data.data);
      setSelectedRole(res.data.data.role); // initialize with current role
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenRoleModal = () => {
    setSelectedRole(user.role);
    setShowRoleModal(true);
  };

  const handleConfirmRoleChange = () => {
    if (selectedRole === user.role) {
      setShowRoleModal(false);
      return;
    }
    setShowRoleModal(false);
    setShowPasswordModal(true);
  };

  const handleUpdateRole = async () => {
    if (!adminPassword) {
      Alert.alert('Required', 'Please enter your admin password to confirm.');
      return;
    }
    try {
      setUpdatingRole(true);
      await api.put(`/users/admin/${id}/role`, { role: selectedRole, password: adminPassword });
      setShowPasswordModal(false);
      setAdminPassword('');
      fetchUser(); // Refresh user data
      Alert.alert('Success', `${user.name} is now a ${selectedRole}`);
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to update role');
      console.error(err);
    } finally {
      setUpdatingRole(false);
    }
  };

  if (loading || !user) {
    return (
      <SafeAreaView style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

  const attempts = user.attempts || [];
  const contacts = user.contacts || [];

  const avgScore = attempts.length
    ? Math.round(attempts.reduce((acc: number, curr: any) => acc + curr.score, 0) / attempts.length)
    : 0;

  const handleSendEmail = () => {
    if (user.email) {
      Linking.openURL(`mailto:${user.email}`).catch(() => {
        Alert.alert('Error', 'Could not open email client.');
      });
    }
  };

  const handleSendMessage = () => {
    router.push('/(tabs)/community');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>User Profile</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={StyleSheet.absoluteFill}>
          <TouchableWithoutFeedback onPress={handleTapWhitespace}>
            <View style={{ flex: 1 }} />
          </TouchableWithoutFeedback>
        </View>

        <View style={{ flex: 1 }} pointerEvents="box-none">
          {/* Profile Card */}
          <View style={styles.profileCard}>
            <View style={[StyleSheet.absoluteFill, { borderRadius: borderRadii.l, overflow: 'hidden' }]}>
              <TouchableWithoutFeedback onPress={handleTapWhitespace}>
                <View style={{ flex: 1 }} />
              </TouchableWithoutFeedback>
            </View>

            <View style={styles.avatarLarge}>
              <Text style={styles.avatarLargeText}>{user.name ? user.name.charAt(0).toUpperCase() : 'U'}</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
              <Text style={styles.userNameLarge}>{user.name}</Text>
              {user.role && user.role !== 'user' && (
                <View style={[styles.roleBadge, user.role === 'admin' ? styles.roleAdmin : styles.roleMod]}>
                  <Text style={styles.roleText}>{user.role.toUpperCase()}</Text>
                </View>
              )}
              <TouchableOpacity style={{ marginLeft: 8 }} onPress={handleOpenRoleModal}>
                <MaterialCommunityIcons name="pencil-circle-outline" size={20} color={colors.primary} />
              </TouchableOpacity>
            </View>
            <Text key={`email-${selectionKey}`} style={styles.userEmailLarge} selectable={true}>{user.email}</Text>

            <View style={styles.userIdBadge}>
              <Text key={`id-${selectionKey}`} style={styles.userIdText} selectable={true}>@{user.username}</Text>
            </View>

            <View style={styles.profileStatsRow}>
              <View style={styles.profileStatItem}>
                <Text style={styles.profileStatNum}>{attempts.length}</Text>
                <Text style={styles.profileStatLabel}>Tests Taken</Text>
              </View>
              <View style={styles.profileStatDivider} />
              <View style={styles.profileStatItem}>
                <Text style={styles.profileStatNum}>{avgScore}</Text>
                <Text style={styles.profileStatLabel}>Avg Score</Text>
              </View>
              <View style={styles.profileStatDivider} />
              <View style={styles.profileStatItem}>
                <Text style={styles.profileStatNum}>{user.streak || 0}</Text>
                <Text style={styles.profileStatLabel}>Day Streak</Text>
              </View>
            </View>
          </View>

          {/* Action Row */}
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.actionBtn} onPress={handleSendEmail}>
              <MaterialCommunityIcons name="email-outline" size={20} color="#fff" />
              <Text style={styles.actionBtnText}>Send Email</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.secondary }]} onPress={handleSendMessage}>
              <MaterialCommunityIcons name="message-text-outline" size={20} color="#fff" />
              <Text style={styles.actionBtnText}>Message</Text>
            </TouchableOpacity>
          </View>

          {/* Contacts Section */}
          <View style={{ marginBottom: 24 }}>
            <Text style={styles.sectionTitle}>In Contact With</Text>
            {contacts.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {contacts.map((contact: any, idx: number) => (
                  <View key={idx} style={styles.contactBadge}>
                    <View style={styles.contactAvatar}>
                      <Text style={styles.contactAvatarText}>{contact.name ? contact.name.charAt(0).toUpperCase() : '?'}</Text>
                    </View>
                    <Text style={styles.contactName}>{contact.name?.split(' ')[0]}</Text>
                  </View>
                ))}
              </ScrollView>
            ) : (
              <Text style={{ ...typography.caption, color: colors.textSecondary, fontStyle: 'italic', marginTop: 4 }}>
                This user has not messaged anyone yet.
              </Text>
            )}
          </View>

          <Text style={styles.sectionTitle}>Test Performance</Text>

          {attempts.length > 0 ? (
            attempts.map((attempt: any, index: number) => {
              const totalQs = attempt.correctCount + attempt.incorrectCount + attempt.skippedCount;
              const accuracy = totalQs > 0 ? Math.round((attempt.correctCount / totalQs) * 100) : 0;
              return (
                <TouchableOpacity
                  key={attempt._id || index}
                  style={styles.attemptCard}
                  onPress={() => {
                    if (attempt.examId?._id) {
                      router.push(`/test/${attempt.examId._id}/result?attemptId=${attempt._id}`);
                    }
                  }}
                >
                  <View style={styles.attemptHeader}>
                    <Text style={styles.attemptExamTitle}>{attempt.examId?.title || 'Unknown Exam'}</Text>
                    <Text style={styles.attemptDate}>
                      {attempt.endTime ? new Date(attempt.endTime).toLocaleDateString() : 'N/A'}
                    </Text>
                    <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} style={{ marginLeft: 8 }} />
                  </View>

                  <View style={styles.attemptMetrics}>
                    <View style={styles.metricBox}>
                      <Text style={styles.metricLabel}>Score</Text>
                      <Text style={[styles.metricValue, { color: colors.success }]}>{attempt.score}</Text>
                    </View>
                    <View style={styles.metricBox}>
                      <Text style={styles.metricLabel}>Accuracy</Text>
                      <Text style={[styles.metricValue, { color: colors.primary }]}>{accuracy}%</Text>
                    </View>
                    <View style={styles.metricBox}>
                      <Text style={styles.metricLabel}>Correct</Text>
                      <Text style={[styles.metricValue, { color: colors.success }]}>{attempt.correctCount}</Text>
                    </View>
                    <View style={styles.metricBox}>
                      <Text style={styles.metricLabel}>Wrong</Text>
                      <Text style={[styles.metricValue, { color: colors.error }]}>{attempt.incorrectCount}</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })
          ) : (
            <View style={styles.emptyCard}>
              <MaterialCommunityIcons name="text-box-remove-outline" size={32} color={colors.textSecondary} />
              <Text style={styles.emptyText}>This user has not attempted any tests yet.</Text>
            </View>
          )}

          <View style={{ height: 40 }} />
        </View>
      </ScrollView>

      {/* Role Selection Modal */}
      <Modal visible={showRoleModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Change User Role</Text>
            <Text style={styles.modalSubtitle}>Select a new access level for {user.name}</Text>

            {['user', 'moderator', 'admin'].map((r) => (
              <TouchableOpacity
                key={r}
                style={[styles.roleOptionBtn, selectedRole === r && styles.roleOptionBtnSelected]}
                onPress={() => setSelectedRole(r)}
              >
                <Text style={[styles.roleOptionText, selectedRole === r && styles.roleOptionTextSelected]}>
                  {r.toUpperCase()}
                </Text>
                <View style={styles.radioCircle}>
                  {selectedRole === r && <View style={styles.radioInner} />}
                </View>
              </TouchableOpacity>
            ))}

            <View style={styles.modalBtnRow}>
              <TouchableOpacity style={[styles.modalBtn, styles.modalBtnCancel]} onPress={() => setShowRoleModal(false)}>
                <Text style={styles.modalBtnCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, styles.modalBtnPrimary]} onPress={handleConfirmRoleChange}>
                <Text style={styles.modalBtnPrimaryText}>Change</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Password Prompt Modal */}
      <Modal visible={showPasswordModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Authentication Required</Text>
            <Text style={styles.modalSubtitle}>Enter your admin password to make {user.name} a {selectedRole.toUpperCase()}</Text>

            <TextInput
              style={styles.passwordInput}
              placeholder="Admin Password"
              secureTextEntry
              value={adminPassword}
              onChangeText={setAdminPassword}
              autoFocus
            />

            <View style={styles.modalBtnRow}>
              <TouchableOpacity style={[styles.modalBtn, styles.modalBtnCancel]} onPress={() => setShowPasswordModal(false)} disabled={updatingRole}>
                <Text style={styles.modalBtnCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, styles.modalBtnPrimary]} onPress={handleUpdateRole} disabled={updatingRole}>
                {updatingRole ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.modalBtnPrimaryText}>Confirm</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 20, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { marginRight: 16 },
  headerTitle: { ...typography.h3, fontWeight: '800', color: colors.textPrimary },
  content: { padding: 20 },

  profileCard: { backgroundColor: '#fff', borderRadius: borderRadii.l, padding: 24, alignItems: 'center', marginBottom: 20, ...shadows.medium },
  avatarLarge: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.primaryDark, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  avatarLargeText: { fontSize: 32, fontWeight: '800', color: '#fff' },
  userNameLarge: { ...typography.h3, color: colors.textPrimary, fontWeight: '800' },
  roleBadge: { marginLeft: 8, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  roleAdmin: { backgroundColor: '#ffebee' },
  roleMod: { backgroundColor: '#e8f5e9' },
  roleText: { fontSize: 9, fontWeight: '800', color: colors.textPrimary },
  userEmailLarge: { ...typography.body, color: colors.textSecondary, marginBottom: 12 },
  userIdBadge: { backgroundColor: '#f0f0f0', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, marginBottom: 20 },
  userIdText: { fontSize: 11, fontFamily: 'monospace', color: colors.textSecondary },

  profileStatsRow: { flexDirection: 'row', width: '100%', justifyContent: 'center', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 16 },
  profileStatItem: { alignItems: 'center', flex: 1 },
  profileStatNum: { fontSize: 20, fontWeight: '800', color: colors.primary },
  profileStatLabel: { fontSize: 11, color: colors.textSecondary, marginTop: 4, textTransform: 'uppercase', fontWeight: '600' },
  profileStatDivider: { width: 1, height: 30, backgroundColor: colors.border },

  actionRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 },
  actionBtn: { flex: 0.48, flexDirection: 'row', backgroundColor: colors.primary, paddingVertical: 12, borderRadius: borderRadii.m, justifyContent: 'center', alignItems: 'center', ...shadows.small },
  actionBtnText: { color: '#fff', fontWeight: '700', marginLeft: 8, fontSize: 14 },

  sectionTitle: { ...typography.h4, fontWeight: '800', color: colors.primaryDark, marginBottom: 16 },

  contactBadge: { alignItems: 'center', marginRight: 16, backgroundColor: '#fff', padding: 12, borderRadius: borderRadii.m, borderWidth: 1, borderColor: colors.border },
  contactAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.secondary, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  contactAvatarText: { color: '#fff', fontWeight: '800' },
  contactName: { fontSize: 11, fontWeight: '600', color: colors.textPrimary },

  attemptCard: { backgroundColor: '#fff', borderRadius: borderRadii.m, padding: 16, marginBottom: 12, ...shadows.small, borderWidth: 1, borderColor: colors.border },
  attemptHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  attemptExamTitle: { ...typography.body, fontWeight: '700', color: colors.textPrimary, flex: 1, marginRight: 12 },
  attemptDate: { ...typography.caption, color: colors.textSecondary },

  attemptMetrics: { flexDirection: 'row', justifyContent: 'space-between' },
  metricBox: { alignItems: 'center', flex: 1 },
  metricLabel: { fontSize: 11, color: colors.textSecondary, marginBottom: 4 },
  metricValue: { fontSize: 16, fontWeight: '800' },

  emptyCard: { backgroundColor: '#fff', borderRadius: borderRadii.m, padding: 32, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed' },
  emptyText: { ...typography.body, color: colors.textSecondary, marginTop: 12, textAlign: 'center' },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContainer: { width: '85%', backgroundColor: '#fff', borderRadius: borderRadii.l, padding: 24, ...shadows.large },
  modalTitle: { ...typography.h3, color: colors.primaryDark, marginBottom: 8, textAlign: 'center' },
  modalSubtitle: { ...typography.caption, color: colors.textSecondary, marginBottom: 24, textAlign: 'center' },
  passwordInput: { backgroundColor: '#f8f9fa', borderWidth: 1, borderColor: colors.border, borderRadius: borderRadii.m, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 24, ...typography.body },
  roleOptionBtn: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderRadius: borderRadii.m, backgroundColor: '#f8f9fa', marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  roleOptionBtnSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  roleOptionText: { ...typography.body, fontWeight: '600', color: colors.textPrimary },
  roleOptionTextSelected: { color: '#fff' },
  radioCircle: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.border, justifyContent: 'center', alignItems: 'center' },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#fff' },
  modalBtnRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  modalBtn: { flex: 0.48, paddingVertical: 14, borderRadius: borderRadii.m, alignItems: 'center', justifyContent: 'center' },
  modalBtnCancel: { backgroundColor: '#f0f0f0' },
  modalBtnCancelText: { ...typography.body, color: colors.textPrimary, fontWeight: '600' },
  modalBtnPrimary: { backgroundColor: colors.primary },
  modalBtnPrimaryText: { ...typography.body, color: '#fff', fontWeight: '700' },
});
