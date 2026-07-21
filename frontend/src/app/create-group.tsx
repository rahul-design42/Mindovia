import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, Alert, Image } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { colors, typography, borderRadii } from '../theme';
import api from '../services/api';
import * as ImagePicker from 'expo-image-picker';

const EXAM_FOCUSES = ['UPSC', 'SSC CGL', 'CAT', 'GATE', 'Banking', 'JEE', 'NEET', 'Railways', 'State PSC', 'General Discussion', 'Custom'];

export default function CreateGroupScreen() {
  const router = useRouter();
  const { institutionId } = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);
  
  // Form State
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [privacy, setPrivacy] = useState<'Public'|'Private'>('Public');
  const [examFocus, setExamFocus] = useState('');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  
  // Member selection
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [selectedMembers, setSelectedMembers] = useState<any[]>([]);

  const handleNext = () => {
    if (step === 1 && !name.trim()) return Alert.alert('Error', 'Group Name is required');
    if (step === 5 && !examFocus) return Alert.alert('Error', 'Please select an exam focus');
    setStep(prev => prev + 1);
  };

  const handleBack = () => {
    if (step > 1) setStep(prev => prev - 1);
    else router.back();
  };

  const handleCreate = async () => {
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('name', name);
      formData.append('description', description);
      formData.append('privacy', privacy);
      formData.append('examFocus', examFocus);
      
      if (institutionId) {
        formData.append('institutionId', institutionId as string);
      }
      
      selectedMembers.forEach(m => formData.append('memberIds[]', m._id));

      if (avatarUri) {
        formData.append('avatar', {
          uri: avatarUri,
          name: 'group_avatar.jpg',
          type: 'image/jpeg'
        } as any);
      }

      const res = await api.post('/groups', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      const newGroupId = res.data.data._id || res.data.data.id;
      router.replace({ pathname: `/chat/${newGroupId}` as any, params: { name, type: 'group' } });
      
    } catch (e: any) {
      console.error(e);
      Alert.alert('Error', e.response?.data?.message || 'Failed to create group');
    } finally {
      setLoading(false);
    }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setAvatarUri(result.assets[0].uri);
    }
  };

  const takePhoto = async () => {
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
    if (permissionResult.granted === false) {
      Alert.alert("Permission Refused", "You've refused to allow this app to access your camera!");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setAvatarUri(result.assets[0].uri);
    }
  };

  const removeImage = () => setAvatarUri(null);

  const searchUsers = async (text: string) => {
    setSearchQuery(text);
    if (!text.trim()) return setSearchResults([]);
    try {
      // Assuming global search by username or local contacts
      const res = await api.get(`/users/search?q=${text}`);
      setSearchResults(res.data.data);
    } catch (e) {
      console.error(e);
    }
  };

  const toggleMember = (user: any) => {
    if (selectedMembers.find(m => m._id === user._id)) {
      setSelectedMembers(prev => prev.filter(m => m._id !== user._id));
    } else {
      setSelectedMembers(prev => [...prev, user]);
    }
  };

  const renderStepIndicator = () => {
    const totalSteps = 6;
    return (
      <View style={styles.progressContainer}>
        {Array.from({ length: totalSteps }).map((_, i) => (
          <View key={i} style={[styles.progressDot, step >= i + 1 && styles.progressDotActive]} />
        ))}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Create Group</Text>
      </View>
      {renderStepIndicator()}

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 24 }}>
        
        {step === 1 && (
          <View style={styles.stepContainer}>
            <MaterialCommunityIcons name="format-title" size={48} color={colors.primary} style={{ alignSelf: 'center', marginBottom: 20 }} />
            <Text style={styles.stepTitle}>Group Name</Text>
            <Text style={styles.stepSubtitle}>Provide a clear and descriptive name for your group.</Text>
            <TextInput style={styles.input} placeholder="e.g. UPSC 2027 Study Circle" value={name} onChangeText={setName} autoFocus />
          </View>
        )}

        {step === 2 && (
          <View style={styles.stepContainer}>
            <MaterialCommunityIcons name="text-box-outline" size={48} color={colors.primary} style={{ alignSelf: 'center', marginBottom: 20 }} />
            <Text style={styles.stepTitle}>Group Description</Text>
            <Text style={styles.stepSubtitle}>What is the purpose of this group? (Optional)</Text>
            <TextInput style={[styles.input, { height: 120, textAlignVertical: 'top' }]} placeholder="Discuss strategies, share materials..." value={description} onChangeText={setDescription} multiline autoFocus />
          </View>
        )}

        {step === 3 && (
          <View style={styles.stepContainer}>
            <MaterialCommunityIcons name="camera-outline" size={48} color={colors.primary} style={{ alignSelf: 'center', marginBottom: 20 }} />
            <Text style={styles.stepTitle}>Group Picture</Text>
            <Text style={styles.stepSubtitle}>Help members recognize the group easily.</Text>
            <View style={styles.avatarPreviewContainer}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Text style={{ fontSize: 40, color: '#fff', fontWeight: 'bold' }}>{name ? name.charAt(0).toUpperCase() : 'G'}</Text>
                </View>
              )}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 24 }}>
              <TouchableOpacity style={styles.picBtn} onPress={pickImage}>
                <MaterialCommunityIcons name="image" size={24} color={colors.primary} />
                <Text style={styles.picBtnText}>Gallery</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.picBtn} onPress={takePhoto}>
                <MaterialCommunityIcons name="camera" size={24} color={colors.primary} />
                <Text style={styles.picBtnText}>Camera</Text>
              </TouchableOpacity>
              {avatarUri && (
                <TouchableOpacity style={styles.picBtn} onPress={removeImage}>
                  <MaterialCommunityIcons name="delete" size={24} color="#d32f2f" />
                  <Text style={[styles.picBtnText, { color: '#d32f2f' }]}>Remove</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {step === 4 && (
          <View style={styles.stepContainer}>
            <MaterialCommunityIcons name="shield-check-outline" size={48} color={colors.primary} style={{ alignSelf: 'center', marginBottom: 20 }} />
            <Text style={styles.stepTitle}>Privacy</Text>
            <Text style={styles.stepSubtitle}>Who can join this group?</Text>
            <View style={styles.privacyContainer}>
              <TouchableOpacity style={[styles.optionCard, privacy === 'Public' && styles.optionSelected]} onPress={() => setPrivacy('Public')}>
                <MaterialCommunityIcons name="earth" size={24} color={privacy === 'Public' ? colors.primary : colors.textSecondary} />
                <View style={{ marginLeft: 12 }}>
                  <Text style={styles.optionTitle}>Public</Text>
                  <Text style={styles.optionSub}>Anyone can join directly</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.optionCard, privacy === 'Private' && styles.optionSelected]} onPress={() => setPrivacy('Private')}>
                <MaterialCommunityIcons name="lock-outline" size={24} color={privacy === 'Private' ? colors.primary : colors.textSecondary} />
                <View style={{ marginLeft: 12 }}>
                  <Text style={styles.optionTitle}>Private</Text>
                  <Text style={styles.optionSub}>Requires approval to join</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {step === 5 && (
          <View style={styles.stepContainer}>
            <MaterialCommunityIcons name="book-education-outline" size={48} color={colors.primary} style={{ alignSelf: 'center', marginBottom: 20 }} />
            <Text style={styles.stepTitle}>Exam Focus</Text>
            <Text style={styles.stepSubtitle}>What examination is this group targeting?</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 16 }}>
              {EXAM_FOCUSES.map(item => (
                <TouchableOpacity key={item} style={[styles.pillOption, examFocus === item && styles.pillSelected]} onPress={() => setExamFocus(item)}>
                  <Text style={[styles.pillText, examFocus === item && { color: '#fff' }]}>{item}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {step === 6 && (
          <View style={styles.stepContainer}>
            <MaterialCommunityIcons name="account-multiple-plus-outline" size={48} color={colors.primary} style={{ alignSelf: 'center', marginBottom: 20 }} />
            <Text style={styles.stepTitle}>Invite Members</Text>
            <Text style={styles.stepSubtitle}>Search contacts by Name or globally by Unique ID.</Text>
            
            <View style={styles.searchBar}>
              <MaterialCommunityIcons name="magnify" size={24} color={colors.textSecondary} />
              <TextInput style={styles.searchInputInline} placeholder="Search Name or ID..." value={searchQuery} onChangeText={searchUsers} />
            </View>
            
            {searchResults.length > 0 && (
              <View style={styles.searchResultsContainer}>
                {searchResults.map((item) => {
                  const isSelected = !!selectedMembers.find(m => m._id === item._id);
                  return (
                    <TouchableOpacity key={item._id} style={styles.userRow} onPress={() => toggleMember(item)}>
                      <View style={styles.userAvatar}>
                        <Text style={styles.userAvatarText}>{item.name.charAt(0)}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.userName}>{item.name}</Text>
                        <Text style={{ fontSize: 11, color: colors.textSecondary }}>@{item.username}</Text>
                      </View>
                      <MaterialCommunityIcons name={isSelected ? "check-circle" : "circle-outline"} size={24} color={isSelected ? colors.primary : colors.border} />
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {selectedMembers.length > 0 && (
              <View style={styles.selectedMembersSection}>
                <Text style={styles.selectedTitle}>{selectedMembers.length} Selected Members</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {selectedMembers.map(m => (
                    <View key={m._id} style={styles.selectedPill}>
                      <Text style={styles.selectedPillText}>{m.name}</Text>
                      <TouchableOpacity onPress={() => toggleMember(m)}>
                        <MaterialCommunityIcons name="close" size={16} color="#fff" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </View>
        )}
        <View style={{ height: 40 }} />
      </ScrollView>

      <View style={styles.footer}>
        {step < 6 ? (
          <TouchableOpacity style={styles.primaryBtn} onPress={handleNext}>
            <Text style={styles.primaryBtnText}>Next Step</Text>
            <MaterialCommunityIcons name="arrow-right" size={20} color="#fff" />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.primaryBtn} onPress={handleCreate} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : (
              <>
                <Text style={styles.primaryBtnText}>Finish & Create</Text>
                <MaterialCommunityIcons name="check" size={20} color="#fff" />
              </>
            )}
          </TouchableOpacity>
        )}
      </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: colors.primaryDark, marginLeft: 12 },
  backBtn: { padding: 4 },
  progressContainer: { flexDirection: 'row', paddingHorizontal: 24, paddingTop: 16, gap: 8 },
  progressDot: { flex: 1, height: 4, backgroundColor: '#f0f0f0', borderRadius: 2 },
  progressDotActive: { backgroundColor: colors.primary },
  stepContainer: { flex: 1, paddingTop: 20 },
  stepTitle: { fontSize: 24, fontWeight: '800', color: colors.primaryDark, textAlign: 'center', marginBottom: 8 },
  stepSubtitle: { fontSize: 14, color: colors.textSecondary, textAlign: 'center', marginBottom: 32 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 16, fontSize: 16, backgroundColor: '#fafafa' },
  avatarPreviewContainer: { alignSelf: 'center', marginBottom: 20 },
  avatarImage: { width: 140, height: 140, borderRadius: 70, borderWidth: 4, borderColor: '#fff' },
  avatarPlaceholder: { width: 140, height: 140, borderRadius: 70, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', elevation: 4 },
  picBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f4f6f8', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20 },
  picBtnText: { marginLeft: 6, fontWeight: '600', color: colors.textPrimary },
  privacyContainer: { flexDirection: 'column', gap: 16 },
  optionCard: { flexDirection: 'row', alignItems: 'center', padding: 16, borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: '#fafafa' },
  optionSelected: { borderColor: colors.primary, backgroundColor: '#eff6ff' },
  optionTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  optionSub: { fontSize: 13, color: colors.textSecondary, marginTop: 4 },
  pillOption: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff' },
  pillSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  pillText: { fontWeight: '600', color: colors.textPrimary, fontSize: 14 },
  searchBar: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, height: 50, backgroundColor: '#fafafa' },
  searchInputInline: { flex: 1, marginLeft: 8, fontSize: 16 },
  searchResultsContainer: { marginTop: 16, borderWidth: 1, borderColor: colors.border, borderRadius: 12, overflow: 'hidden' },
  userRow: { flexDirection: 'row', alignItems: 'center', padding: 12, borderBottomWidth: 1, borderBottomColor: '#f0f0f0', backgroundColor: '#fff' },
  userAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#e0e0e0', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  userAvatarText: { fontWeight: '700', fontSize: 16 },
  userName: { fontWeight: '600', fontSize: 15, color: colors.textPrimary },
  selectedMembersSection: { marginTop: 24 },
  selectedTitle: { fontSize: 14, fontWeight: '700', color: colors.primaryDark, marginBottom: 12 },
  selectedPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  selectedPillText: { color: '#fff', fontSize: 13, fontWeight: '600', marginRight: 6 },
  footer: { padding: 16, borderTopWidth: 1, borderTopColor: '#f0f0f0', backgroundColor: '#fff' },
  primaryBtn: { flexDirection: 'row', justifyContent: 'center', gap: 8, backgroundColor: colors.primary, padding: 16, borderRadius: 12, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' }
});
