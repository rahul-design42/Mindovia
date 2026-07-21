// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Image, Modal, TextInput, Switch, Alert, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors, typography, borderRadii, spacing } from '../../../../theme';
import api from '../../../../services/api';
import { useAuth } from '../../../../context/AuthContext';

export default function SpaceWorkspaceScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  
  const [loading, setLoading] = useState(true);
  const [space, setSpace] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [activeTab, setActiveTab] = useState('Overview');
  
  const [subjects, setSubjects] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [resources, setResources] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [userRole, setUserRole] = useState<string>('Student');

  // Modals state
  const [classModal, setClassModal] = useState(false);
  const [newClass, setNewClass] = useState({ name: '', description: '', academicYear: '', section: '' });

  const tabs = ['Overview', 'Classes', 'Teachers', 'Subjects', 'Resources', 'Announcements', 'Exams', 'Calendar'];

  useEffect(() => {
    if (id) fetchData();
  }, [id]);

  const fetchData = async () => {
    try {
      setLoading(true);

      const spaceRes = await api.get(`/institutions/${id}`).catch(() => null);
      if (!spaceRes || !spaceRes.data?.data) {
        Alert.alert('Error', 'Institution not found');
        router.back();
        return;
      }
      setSpace(spaceRes.data.data);
      
      const membersRes = await api.get(`/institutions/${id}/members`).catch(() => ({ data: { data: [] } }));
      const allMembers = membersRes.data.data || [];
      


      setMembers(allMembers);

      const userId = user?._id || user?.id;
      const currentUserMember = allMembers.find((m: any) => m.userId?._id === userId || m.userId === userId);
      const currentRole = currentUserMember?.role || 'Student';
      setUserRole(currentRole);
      
      const hasAdminRights = currentRole === 'Owner' || currentRole === 'Institution Admin';

      const [
        dashboardRes, classesRes, subjectsRes, resourcesRes, 
        annRes, calRes, examsRes
      ] = await Promise.allSettled([
        hasAdminRights ? api.get(`/institutions/${id}/dashboard`) : Promise.resolve({ data: { data: { stats: {} } } }),
        api.get(`/classes?institutionId=${id}`),
        api.get(`/subjects?institutionId=${id}`),
        api.get(`/resources?institutionId=${id}`),
        api.get(`/announcements?institutionId=${id}`),
        api.get(`/institutions/${id}/calendar`),
        api.get(`/upsc/exams?institutionId=${id}`).catch(() => ({ data: { data: [] } }))
      ]);

      if (dashboardRes.status === 'fulfilled') setStats(dashboardRes.value.data?.data?.stats || {});
      if (classesRes.status === 'fulfilled') setClasses(classesRes.value.data?.data || []);
      if (subjectsRes.status === 'fulfilled') setSubjects(subjectsRes.value.data?.data || []);
      if (resourcesRes.status === 'fulfilled') setResources(resourcesRes.value.data?.data || []);
      if (annRes.status === 'fulfilled') setAnnouncements(annRes.value.data?.data || []);
      if (calRes.status === 'fulfilled') setCalendarEvents(calRes.value.data?.data || []);
      if (examsRes.status === 'fulfilled') setExams(examsRes.value.data?.data || []);

    } catch (error: any) {
      console.error('Error fetching data:', error);
      Alert.alert('Error', 'Failed to load institution data.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateClass = async () => {
      try {
          await api.post('/classes', { ...newClass, institutionId: id });
          setClassModal(false);
          setNewClass({ name: '', description: '', academicYear: '', section: '' });
          fetchData();
      } catch (e: any) {
          Alert.alert('Error', e.response?.data?.message || 'Failed to create class');
      }
  };

  if (loading || !space) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // Check frontend permissions
  const canCreateClasses = userRole === 'Institution Admin' || userRole === 'Owner' || (userRole === 'Teacher' && space.settings?.teacherPermissions?.createClasses !== false);
  const canCreateSubjects = userRole === 'Institution Admin' || userRole === 'Owner' || (userRole === 'Teacher' && space.settings?.teacherPermissions?.createSubjects !== false);
  const canUploadResources = userRole === 'Institution Admin' || userRole === 'Owner' || (userRole === 'Teacher' && space.settings?.teacherPermissions?.uploadResources !== false);
  const canCreateAnnouncements = userRole === 'Institution Admin' || userRole === 'Owner' || (userRole === 'Teacher' && space.settings?.teacherPermissions?.createAnnouncements !== false);
  const canCreateExams = userRole === 'Institution Admin' || userRole === 'Owner' || (userRole === 'Teacher' && space.settings?.teacherPermissions?.createExams !== false);

  const renderOverview = () => (
    <View style={styles.tabContent}>
        <Text style={styles.sectionTitle}>Featured Resources</Text>
        <View style={styles.premiumCard}>
            {resources.length === 0 ? (
                <Text style={styles.emptyText}>No resources shared yet.</Text>
            ) : (
                resources.slice(0, 3).map((res: any, idx) => (
                    <View key={idx} style={[styles.memberRow, {borderBottomWidth: 0}]}><Text>{res.title || 'Resource Document'}</Text></View>
                ))
            )}
        </View>

        <Text style={styles.sectionTitle}>Recent Announcements</Text>
        <View style={styles.premiumCard}>
            {announcements.length === 0 ? (
                <Text style={styles.emptyText}>No recent announcements.</Text>
            ) : (
                announcements.slice(0, 3).map((ann: any, idx) => (
                    <View key={idx} style={[styles.memberRow, {borderBottomWidth: 0}]}><Text style={{fontWeight: '600'}}>{ann.title}</Text></View>
                ))
            )}
        </View>
    </View>
  );

  const renderClasses = () => (
      <View style={styles.tabContent}>
          <View style={styles.tabHeaderRow}>
              <Text style={styles.sectionTitle}>Academic Classes</Text>
              {canCreateClasses && (
                  <TouchableOpacity style={styles.createBtn} onPress={() => setClassModal(true)}>
                      <MaterialCommunityIcons name="plus" size={16} color="#fff" />
                      <Text style={styles.createBtnText}>New Class</Text>
                  </TouchableOpacity>
              )}
          </View>
          {classes.length === 0 ? (
               <View style={styles.emptyState}>
                  <MaterialCommunityIcons name="google-classroom" size={48} color={colors.textTertiary} />
                  <Text style={styles.emptyText}>No classes established.</Text>
              </View>
          ) : (
              classes.map(cls => (
                  <View key={cls._id} style={styles.premiumCard}>
                      <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start'}}>
                          <View style={{flex: 1}}>
                              <Text style={styles.classTitle}>{cls.name}</Text>
                              <Text style={styles.classDesc}>{cls.description || 'No description provided'}</Text>
                          </View>
                          <View style={styles.premiumBadge}><Text style={styles.premiumBadgeText}>{cls.section || 'General'}</Text></View>
                      </View>
                      <View style={styles.classFooter}>
                          <Text style={styles.classMeta}>Code: {cls.classCode || cls.inviteLink}</Text>
                          <Text style={styles.classMeta}>{cls.students?.length || 0} Students</Text>
                      </View>
                  </View>
              ))
          )}
      </View>
  );

  const renderTeachers = () => (
      <View style={styles.tabContent}>
          <Text style={styles.sectionTitle}>Faculty & Teachers</Text>
          <View style={styles.teachersGrid}>
              {members.filter(m => m.role === 'Teacher' || m.role === 'Institution Admin' || m.role === 'Owner').map(member => (
                  <TouchableOpacity key={member._id} style={styles.teacherCard} onPress={() => router.push(`/profile/educator/${member.userId?._id || member.userId}`)}>
                      <View style={styles.teacherAvatar}>
                          {member.userId?.avatar ? (
                              <Image source={{ uri: member.userId.avatar }} style={{ width: 48, height: 48, borderRadius: 24 }} />
                          ) : (
                              <Text style={styles.teacherAvatarText}>{member.userId?.name?.charAt(0) || member.userId?.displayName?.charAt(0) || 'T'}</Text>
                          )}
                      </View>
                      <Text style={styles.teacherName}>{member.userId?.name || member.userId?.displayName || member.userId?.username}</Text>
                      <Text style={styles.teacherRole}>{member.role}</Text>
                  </TouchableOpacity>
              ))}
          </View>
      </View>
  );

  const renderSubjects = () => (
      <View style={styles.tabContent}>
          <View style={styles.tabHeaderRow}>
              <Text style={styles.sectionTitle}>Academic Subjects</Text>
              {canCreateSubjects && (
                  <TouchableOpacity style={styles.createBtn} onPress={() => Alert.alert('WIP', 'Subject creation modal opens here')}>
                      <MaterialCommunityIcons name="plus" size={16} color="#fff" />
                      <Text style={styles.createBtnText}>New Subject</Text>
                  </TouchableOpacity>
              )}
          </View>
          {subjects.length === 0 ? (
               <View style={styles.emptyState}>
                  <MaterialCommunityIcons name="book-open-variant" size={48} color={colors.textTertiary} />
                  <Text style={styles.emptyText}>No subjects established.</Text>
              </View>
          ) : (
              subjects.map(sub => (
                  <View key={sub._id} style={styles.premiumCard}>
                      <Text style={styles.classTitle}>{sub.name}</Text>
                      <Text style={styles.classDesc}>{sub.description || 'No description provided'}</Text>
                  </View>
              ))
          )}
      </View>
  );

  const renderResources = () => (
      <View style={styles.tabContent}>
          <View style={styles.tabHeaderRow}>
              <Text style={styles.sectionTitle}>Learning Resources</Text>
              {canUploadResources && (
                  <TouchableOpacity style={styles.createBtn} onPress={() => Alert.alert('WIP', 'Resource upload screen opens here')}>
                      <MaterialCommunityIcons name="cloud-upload-outline" size={16} color="#fff" />
                      <Text style={styles.createBtnText}>Upload Resource</Text>
                  </TouchableOpacity>
              )}
          </View>
          {resources.length === 0 ? (
               <View style={styles.emptyState}>
                  <MaterialCommunityIcons name="folder-multiple-outline" size={48} color={colors.textTertiary} />
                  <Text style={styles.emptyText}>No resources uploaded yet.</Text>
              </View>
          ) : (
              resources.map(res => (
                  <View key={res._id} style={styles.premiumCard}>
                      <Text style={styles.classTitle}>{res.title}</Text>
                      <Text style={styles.classDesc}>{res.description}</Text>
                  </View>
              ))
          )}
      </View>
  );

  const renderAnnouncements = () => (
      <View style={styles.tabContent}>
          <View style={styles.tabHeaderRow}>
              <Text style={styles.sectionTitle}>Announcements</Text>
              {canCreateAnnouncements && (
                  <TouchableOpacity style={styles.createBtn} onPress={() => Alert.alert('WIP', 'Announcement creation opens here')}>
                      <MaterialCommunityIcons name="bullhorn-outline" size={16} color="#fff" />
                      <Text style={styles.createBtnText}>Post Announcement</Text>
                  </TouchableOpacity>
              )}
          </View>
          {announcements.length === 0 ? (
               <View style={styles.emptyState}>
                  <MaterialCommunityIcons name="bullhorn" size={48} color={colors.textTertiary} />
                  <Text style={styles.emptyText}>No recent announcements.</Text>
              </View>
          ) : (
              announcements.map(ann => (
                  <View key={ann._id} style={styles.premiumCard}>
                      <Text style={styles.classTitle}>{ann.title}</Text>
                      <Text style={styles.classDesc}>{ann.content}</Text>
                  </View>
              ))
          )}
      </View>
  );

  const renderCalendar = () => (
      <View style={styles.tabContent}>
          <View style={styles.tabHeaderRow}>
              <Text style={styles.sectionTitle}>Academic Calendar</Text>
          </View>
          <View style={styles.emptyState}>
              <MaterialCommunityIcons name="calendar-month" size={48} color={colors.textTertiary} />
              <Text style={styles.emptyText}>No upcoming events scheduled.</Text>
          </View>
      </View>
  );

  const renderExams = () => (
      <View style={styles.tabContent}>
          <View style={styles.tabHeaderRow}>
              <Text style={styles.sectionTitle}>Institutional Exams</Text>
              {canCreateExams && (
                  <TouchableOpacity style={styles.createBtn} onPress={() => router.push(`/editor/exam/create?institutionId=${id}` as any)}>
                      <MaterialCommunityIcons name="plus" size={16} color="#fff" />
                      <Text style={styles.createBtnText}>Create Exam</Text>
                  </TouchableOpacity>
              )}
          </View>
          {exams.length === 0 ? (
               <View style={styles.emptyState}>
                  <MaterialCommunityIcons name="file-document-edit-outline" size={48} color={colors.textSecondary} />
                  <Text style={styles.emptyText}>No exams have been published yet.</Text>
              </View>
          ) : (
              exams.map(ex => (
                  <View key={ex._id} style={styles.premiumCard}>
                      <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4}}>
                          <Text style={styles.classTitle}>{ex.title}</Text>
                          {ex.isDraft && (
                              <View style={[styles.premiumBadge, {backgroundColor: '#fff3e0'}]}>
                                  <Text style={[styles.premiumBadgeText, {color: '#e65100'}]}>DRAFT</Text>
                              </View>
                          )}
                      </View>
                      <Text style={styles.classDesc}>{ex.description || (ex.isDraft ? 'Incomplete Draft' : 'No description')}</Text>
                      <View style={[styles.classFooter, {marginTop: 8}]}>
                          <Text style={styles.classMeta}>{ex.isDraft ? 'Not Published' : `${ex.totalQuestions || 0} Questions`}</Text>
                          <View style={{flexDirection: 'row'}}>
                              {ex.isDraft ? (
                                  <TouchableOpacity onPress={() => router.push(`/editor/exam/${ex._id}` as any)} style={{flexDirection: 'row', alignItems: 'center'}}>
                                      <MaterialCommunityIcons name="pencil-outline" size={16} color={colors.primary} />
                                      <Text style={{color: colors.primary, fontSize: 13, fontWeight: '700', marginLeft: 4}}>Edit</Text>
                                  </TouchableOpacity>
                              ) : (
                                  <TouchableOpacity onPress={() => router.push(`/test/${ex._id}/instructions`)} style={{flexDirection: 'row', alignItems: 'center'}}>
                                      <MaterialCommunityIcons name="play-circle-outline" size={16} color={colors.primary} />
                                      <Text style={{color: colors.primary, fontSize: 13, fontWeight: '700', marginLeft: 4}}>Attempt</Text>
                                  </TouchableOpacity>
                              )}
                          </View>
                      </View>
                  </View>
              ))
          )}
      </View>
  );

  const renderContent = () => {
      switch(activeTab) {
          case 'Overview': return renderOverview();
          case 'Classes': return renderClasses();
          case 'Teachers': return renderTeachers();
          case 'Subjects': return renderSubjects();
          case 'Resources': return renderResources();
          case 'Announcements': return renderAnnouncements();
          case 'Exams': return renderExams();
          case 'Calendar': return renderCalendar();
          default: return (
              <View style={styles.tabContent}>
                  <Text style={styles.sectionTitle}>{activeTab}</Text>
                  <View style={styles.emptyState}>
                      <MaterialCommunityIcons name="application-outline" size={48} color={colors.textTertiary} />
                      <Text style={styles.emptyText}>Workspace module active. Awaiting UI components.</Text>
                  </View>
              </View>
          );
      }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { flexDirection: 'column', alignItems: 'stretch' }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ width: 28 }} />
          <Text style={[styles.headerTitle, { flex: 1 }]} numberOfLines={1}>{space.name}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
          <TouchableOpacity style={{ width: 28, justifyContent: 'center', paddingVertical: 4 }} onPress={() => router.back()}>
            <MaterialCommunityIcons name="arrow-left" size={20} color={colors.textSecondary} />
          </TouchableOpacity>
          <Text style={[styles.headerSubtitle, { marginTop: 0 }]}>Workspace</Text>
        </View>
      </View>

      <View style={styles.tabBarWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabBarScroll}>
          {tabs.map(tab => (
            <TouchableOpacity key={tab} style={[styles.premiumTabItem, activeTab === tab && styles.premiumTabItemActive]} onPress={() => setActiveTab(tab)}>
              <Text style={[styles.premiumTabText, activeTab === tab && styles.premiumTabTextActive]}>{tab}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView style={styles.contentArea}>
        {renderContent()}
      </ScrollView>

      {/* Class Modal */}
      <Modal visible={classModal} transparent animationType="slide">
          <View style={styles.modalOverlay}>
              <View style={styles.modalContent}>
                  <View style={styles.modalHeader}>
                      <Text style={styles.modalTitle}>Create New Class</Text>
                      <TouchableOpacity onPress={() => setClassModal(false)}><MaterialCommunityIcons name="close" size={24} color={colors.textSecondary} /></TouchableOpacity>
                  </View>
                  <TextInput style={styles.input} placeholder="Class Name" value={newClass.name} onChangeText={t => setNewClass({...newClass, name: t})} />
                  <TextInput style={styles.input} placeholder="Section (Optional)" value={newClass.section} onChangeText={t => setNewClass({...newClass, section: t})} />
                  <TextInput style={styles.input} placeholder="Description" value={newClass.description} onChangeText={t => setNewClass({...newClass, description: t})} />
                  <TouchableOpacity onPress={handleCreateClass} style={[styles.btnSolid, {marginTop: 16}]}><Text style={styles.btnSolidText}>Create Class</Text></TouchableOpacity>
              </View>
          </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 10, paddingHorizontal: spacing.m, paddingBottom: spacing.xs, backgroundColor: '#ffffff', zIndex: 11 },
  backBtn: { padding: spacing.xs, marginRight: spacing.s },
  headerTitle: { ...typography.h5, fontWeight: '800', color: colors.textPrimary },
  headerSubtitle: { color: colors.textSecondary, fontSize: 13, fontWeight: '600', marginTop: 2 },
  
  tabBarWrapper: { backgroundColor: '#ffffff', elevation: 4, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.05, shadowRadius: 3, zIndex: 10 },
  tabBarScroll: { paddingHorizontal: spacing.m },
  premiumTabItem: { paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  premiumTabItemActive: { borderBottomColor: colors.primary },
  premiumTabText: { ...typography.body, fontWeight: '600', color: colors.textSecondary },
  premiumTabTextActive: { color: colors.primary, fontWeight: '700' },
  
  contentArea: { flex: 1 },
  tabContent: { padding: spacing.l, paddingBottom: 100 },
  sectionTitle: { ...typography.h6, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.m, letterSpacing: 0.3 },
  


  premiumCard: { backgroundColor: '#fff', borderRadius: borderRadii.l, padding: spacing.m, marginBottom: spacing.l, elevation: 2, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, shadowOffset: {width: 0, height: 2} },
  
  teachersGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  teacherCard: { width: '48%', backgroundColor: '#fff', borderRadius: borderRadii.m, padding: spacing.l, alignItems: 'center', marginBottom: spacing.m, elevation: 2, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, shadowOffset: {width: 0, height: 2} },
  teacherAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#e3f2fd', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  teacherAvatarText: { color: '#1565c0', fontSize: 20, fontWeight: '800' },
  teacherName: { fontSize: 14, fontWeight: '700', color: colors.textPrimary, textAlign: 'center' },
  teacherRole: { fontSize: 12, color: colors.textSecondary, marginTop: 4 },

  memberRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },

  classTitle: { ...typography.h6, color: colors.textPrimary, fontWeight: '800' },
  classDesc: { color: colors.textSecondary, fontSize: 14, marginVertical: 8, lineHeight: 20 },
  classFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#f0f0f0' },
  classMeta: { color: colors.textTertiary, fontSize: 12, fontWeight: '600' },
  premiumBadge: { backgroundColor: '#e3f2fd', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 16 },
  premiumBadgeText: { color: colors.primary, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },

  btnSolid: { backgroundColor: colors.primary, paddingVertical: 14, paddingHorizontal: 24, borderRadius: borderRadii.m, alignItems: 'center', justifyContent: 'center' },
  btnSolidText: { color: '#fff', fontSize: 15, fontWeight: '700' },

  createBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20 },
  createBtnText: { color: '#fff', fontWeight: '700', marginLeft: 6, fontSize: 13 },
  tabHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.m },

  emptyState: { alignItems: 'center', padding: spacing.xxl, backgroundColor: '#fff', borderRadius: borderRadii.l, marginTop: spacing.s },
  emptyText: { color: colors.textSecondary, marginTop: spacing.m, textAlign: 'center', fontSize: 15, fontWeight: '500' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: Platform.OS === 'ios' ? 40 : 24 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { ...typography.h5, fontWeight: '800', color: colors.textPrimary },
  input: { backgroundColor: '#f5f7fa', borderWidth: 1, borderColor: 'transparent', borderRadius: borderRadii.m, padding: 16, marginBottom: 12, fontSize: 15, color: colors.textPrimary },
});
