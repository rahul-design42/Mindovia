// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Image, Linking } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors, typography, borderRadii, spacing } from '../../../../theme';
import api from '../../../../services/api';

export default function SpaceIntroScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [space, setSpace] = useState<any>(null);

  useEffect(() => {
    const fetchSpace = async () => {
      try {
        setLoading(true);
        const res = await api.get(`/learning/space/${id}`);
        if (res.data?.success) {
          setSpace(res.data.data);
        }
      } catch (error) {
        console.error('Error fetching space details:', error);
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchSpace();
  }, [id]);

  if (loading || !space) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const handleEnter = () => {
    router.push(`/learning/space/${id}/workspace`);
  };

  const isTeacher = space.institutionType === 'Independent Teacher' || space.institutionType === 'Teacher Academy';

  return (
    <ScrollView style={styles.container} bounces={false}>
      {/* Cover Image */}
      {space.banner ? (
        <Image source={{ uri: space.banner }} style={{ width: '100%', height: 180, resizeMode: 'cover' }} />
      ) : (
        <View style={styles.coverImage}>
          <MaterialCommunityIcons name="image-outline" size={64} color="rgba(255,255,255,0.3)" />
        </View>
      )}

      <View style={styles.content}>
        <View style={styles.headerRow}>
          <View style={styles.logoContainer}>
            {space.logo ? (
              <Image source={{ uri: space.logo }} style={styles.logo} />
            ) : (
              <MaterialCommunityIcons 
                name={isTeacher ? 'human-male-board' : 'bank'} 
                size={40} 
                color={colors.primary} 
              />
            )}
          </View>
          
          <View style={styles.titleContainer}>
            <Text style={styles.title}>{space.name}</Text>
            <View style={styles.badgeRow}>
              {space.institutionType ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{space.institutionType}</Text>
                </View>
              ) : null}
              {isTeacher && (
                <MaterialCommunityIcons name="check-decagram" size={20} color="#1DA1F2" />
              )}
            </View>
          </View>
        </View>

        <Text style={styles.description}>
          {space.description || `Welcome to ${space.name}. This is your dedicated learning space.`}
        </Text>

        {/* Stats Grid */}
        {space.stats && (
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{space.stats.students}</Text>
              <Text style={styles.statLabel}>Students</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{space.stats.classes}</Text>
              <Text style={styles.statLabel}>Classes</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{space.stats.teachers}</Text>
              <Text style={styles.statLabel}>Teachers</Text>
            </View>
          </View>
        )}

        {/* Contact Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Contact & Info</Text>
          {space.email ? (
            <View style={styles.infoRow}>
              <MaterialCommunityIcons name="email-outline" size={20} color={colors.textSecondary} />
              <Text style={styles.infoText}>{space.email}</Text>
            </View>
          ) : null}
          {space.phone ? (
            <View style={styles.infoRow}>
              <MaterialCommunityIcons name="phone-outline" size={20} color={colors.textSecondary} />
              <Text style={styles.infoText}>{space.phone}</Text>
            </View>
          ) : null}
          {space.website ? (
            <TouchableOpacity style={styles.infoRow} onPress={() => {
              const url = /^https?:\/\//i.test(space.website) ? space.website : `https://${space.website}`;
              Linking.openURL(url).catch(err => console.error('Error opening URL:', err));
            }}>
              <MaterialCommunityIcons name="web" size={20} color={colors.primary} />
              <Text style={[styles.infoText, { color: colors.primary }]}>{space.website}</Text>
            </TouchableOpacity>
          ) : null}
          {(space.address || space.city || space.state || space.country) ? (
            <View style={styles.infoRow}>
              <MaterialCommunityIcons name="map-marker-outline" size={20} color={colors.textSecondary} />
              <Text style={styles.infoText}>{[space.address, space.city, space.state, space.country].filter(Boolean).join(', ')}</Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.primaryBtn} onPress={handleEnter}>
          <Text style={styles.primaryBtnText}>
            Enter {isTeacher ? 'Academy' : 'Institution'}
          </Text>
          <MaterialCommunityIcons name="arrow-right" size={20} color="#fff" />
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  coverImage: {
    height: 180,
    backgroundColor: colors.primaryDark,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: spacing.l,
    marginTop: -40,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: spacing.l,
  },
  logoContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.m,
    borderWidth: 3,
    borderColor: '#ffffff',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  logo: {
    width: 74,
    height: 74,
    borderRadius: 37,
  },
  titleContainer: {
    flex: 1,
    paddingBottom: spacing.xs,
  },
  title: {
    ...typography.h4,
    color: colors.textPrimary,
    fontWeight: '800',
    marginBottom: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badge: {
    backgroundColor: '#e3f2fd',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginRight: 8,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1565c0',
  },
  description: {
    ...typography.body,
    color: colors.textSecondary,
    lineHeight: 22,
    marginBottom: spacing.xl,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#f4f6f8',
    borderRadius: borderRadii.m,
    padding: spacing.m,
    marginBottom: spacing.xl,
  },
  statBox: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    ...typography.h5,
    color: colors.primaryDark,
    fontWeight: '800',
  },
  statLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 4,
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    ...typography.h6,
    color: colors.textPrimary,
    fontWeight: '700',
    marginBottom: spacing.m,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.m,
  },
  infoText: {
    ...typography.body,
    color: colors.textSecondary,
    marginLeft: spacing.s,
    flex: 1,
  },
  footer: {
    padding: spacing.l,
    paddingBottom: spacing.xxl,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
    borderRadius: borderRadii.m,
  },
  primaryBtnText: {
    ...typography.h6,
    color: '#ffffff',
    fontWeight: '700',
    marginRight: 8,
  }
});
