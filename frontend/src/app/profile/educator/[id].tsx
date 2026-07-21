import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Image, ScrollView, TouchableOpacity, ActivityIndicator, Linking } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii, spacing } from '../../../theme';
import api from '../../../services/api';

export default function EducatorProfileScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProfile();
  }, [id]);

  const fetchProfile = async () => {
    try {
      if (id === 'mock') {
        setProfile({
          professionalName: 'Dr. Amit Sharma',
          title: 'Senior Physics Faculty & Researcher',
          tagline: 'Bridging the gap between theoretical physics and real-world engineering.',
          biography: 'With over 15 years of experience in higher education, I specialize in teaching Quantum Mechanics and Classical Thermodynamics. My approach blends rigorous mathematical foundations with practical, experiment-driven learning. I believe every student has the potential to grasp complex concepts when they are broken down logically.\n\nOutside the classroom, I am actively involved in research related to semiconductor physics.',
          subjects: ['Physics', 'Quantum Mechanics', 'Thermodynamics', 'Electromagnetism'],
          expertise: ['JEE Advanced', 'UPSC Mains (Physics)', 'GATE'],
          languages: ['English', 'Hindi', 'Sanskrit'],
          researchPapers: [
            { title: 'Quantum Entanglement in Semiconductor Superlattices', date: 'Oct 2023', link: 'https://example.com' },
            { title: 'Thermodynamic Efficiency of Next-Gen Solar Cells', date: 'Feb 2022', link: 'https://example.com' },
            { title: 'A Novel Approach to Teaching Mechanics using VR', date: 'Aug 2020', link: 'https://example.com' }
          ],
          userId: {
            name: 'Amit Sharma',
            avatar: 'https://images.unsplash.com/photo-1568602471122-7832951cc4c5?ixlib=rb-1.2.1&auto=format&fit=crop&w=500&q=60',
            preferences: {
              coverImage: 'https://images.unsplash.com/photo-1516979187457-637abb4f9353?ixlib=rb-1.2.1&auto=format&fit=crop&w=1000&q=80'
            }
          }
        });
        setLoading(false);
        return;
      }

      // id is userId in this context
      const res = await api.get(`/educator-profile/user/${id}`);
      if (res.data?.data) {
        setProfile(res.data.data);
      }
    } catch (e) {
      console.log('Failed to fetch educator profile');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>;
  
  if (!profile) return (
    <View style={styles.center}>
      <MaterialCommunityIcons name="account-search-outline" size={64} color={colors.textSecondary} />
      <Text style={[typography.h6, { color: colors.textSecondary, marginTop: 16 }]}>Educator profile not found.</Text>
      <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 24, padding: 12, backgroundColor: colors.primary, borderRadius: borderRadii.m }}>
        <Text style={{ color: '#fff', fontWeight: 'bold' }}>Go Back</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView bounces={false} contentContainerStyle={styles.scrollContent}>
        <View style={[styles.coverBanner, { justifyContent: 'center', alignItems: 'center', overflow: 'hidden' }]}>
          {(profile.userId?.preferences?.coverImage || profile.coverImage) ? (
            <Image source={{ uri: profile.userId?.preferences?.coverImage || profile.coverImage }} style={{ width: '100%', height: '100%', position: 'absolute' }} resizeMode="cover" />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.primaryDark }]} />
          )}
        </View>

        <View style={styles.profileSection}>
          <View style={styles.avatarContainer}>
            {(profile.userId?.avatar || profile.profileImage) ? (
              <Image source={{ uri: profile.userId?.avatar || profile.profileImage }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center' }]}>
                <Text style={{ color: '#fff', fontSize: 32, fontWeight: 'bold' }}>{(profile.professionalName || profile.userId?.name || 'T').charAt(0)}</Text>
              </View>
            )}
          </View>

          <Text style={styles.name}>{profile.professionalName || profile.userId?.displayName || profile.userId?.name}</Text>
          <Text style={styles.title}>{profile.title}</Text>
          {profile.tagline ? <Text style={styles.tagline}>{profile.tagline}</Text> : null}

          {profile.biography ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>About</Text>
              <Text style={styles.bio}>{profile.biography}</Text>
            </View>
          ) : null}

          {(profile.subjects?.length > 0 || profile.expertise?.length > 0) && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Domains & Expertise</Text>
              {profile.subjects?.length > 0 && (
                <View style={styles.tagsWrapper}>
                  {profile.subjects.map((s: string, i: number) => (
                    <View key={i} style={styles.tag}><Text style={styles.tagText}>{s}</Text></View>
                  ))}
                </View>
              )}
              {profile.expertise?.length > 0 && (
                <View style={[styles.tagsWrapper, { marginTop: 8 }]}>
                  {profile.expertise.map((s: string, i: number) => (
                    <View key={i} style={[styles.tag, { backgroundColor: '#fff3e0' }]}><Text style={[styles.tagText, { color: '#e65100' }]}>{s}</Text></View>
                  ))}
                </View>
              )}
            </View>
          )}

          {profile.languages?.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Languages</Text>
              <View style={styles.tagsWrapper}>
                {profile.languages.map((s: string, i: number) => (
                  <View key={i} style={[styles.tag, { backgroundColor: '#e8f5e9' }]}><Text style={[styles.tagText, { color: '#2e7d32' }]}>{s}</Text></View>
                ))}
              </View>
            </View>
          )}

          {profile.researchPapers?.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Research Publications</Text>
              {profile.researchPapers.map((paper: any, i: number) => (
                <View key={i} style={styles.paperRow}>
                  <View style={styles.paperIconWrapper}>
                    <MaterialCommunityIcons name="book-open-page-variant" size={20} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.paperTitle}>{paper.title}</Text>
                    <View style={styles.paperMetaRow}>
                      <Text style={styles.paperDate}>Published: {paper.date}</Text>
                      {paper.link ? (
                        <TouchableOpacity onPress={() => Linking.openURL(paper.link)} style={styles.paperLinkBtn}>
                          <Text style={styles.paperLinkText}>Read Paper</Text>
                          <MaterialCommunityIcons name="arrow-top-right" size={12} color={colors.primary} />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' },
  container: { flex: 1, backgroundColor: '#fff' },
  header: { position: 'absolute', top: 50, left: 20, zIndex: 10 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  scrollContent: { paddingBottom: 100 },
  coverBanner: { height: 180, width: '100%', backgroundColor: colors.primaryDark },
  profileSection: { paddingHorizontal: spacing.l, marginTop: -50, backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 20 },
  avatarContainer: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#fff', padding: 4, elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, marginBottom: spacing.s, marginTop: -50 },
  avatar: { flex: 1, borderRadius: 46 },
  name: { ...typography.h4, fontWeight: '800', color: colors.textPrimary },
  title: { ...typography.h6, color: colors.primary, fontWeight: '700', marginBottom: 4 },
  tagline: { ...typography.body, color: colors.textSecondary, fontStyle: 'italic', marginBottom: spacing.l },
  section: { marginBottom: spacing.xl },
  sectionTitle: { ...typography.h6, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.s },
  bio: { ...typography.body, color: colors.textSecondary, lineHeight: 24 },
  tagsWrapper: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#e3f2fd' },
  tagText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  paperRow: { flexDirection: 'row', marginBottom: 20 },
  paperIconWrapper: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#f0f4ff', justifyContent: 'center', alignItems: 'center', marginRight: 16, marginTop: 2 },
  paperTitle: { ...typography.body, fontWeight: '700', color: colors.textPrimary, marginBottom: 6, lineHeight: 22 },
  paperMetaRow: { flexDirection: 'row', alignItems: 'center' },
  paperDate: { fontSize: 13, color: colors.textSecondary, marginRight: 16, fontWeight: '500' },
  paperLinkBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#e3f2fd', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  paperLinkText: { fontSize: 12, fontWeight: '700', color: colors.primary, marginRight: 4 }
});
