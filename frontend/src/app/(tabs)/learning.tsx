// @ts-nocheck
import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Image } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { colors, typography, borderRadii, spacing } from '../../theme';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function LearningScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [spaces, setSpaces] = useState<any[]>([]);
  const [showFabMenu, setShowFabMenu] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const fetchSpaces = async () => {
        try {
          setLoading(true);
          const res = await api.get('/learning/spaces');
          if (res.data?.success) {
            setSpaces(res.data.data);
          }
        } catch (error) {
          console.error('Error fetching learning spaces:', error);
        } finally {
          setLoading(false);
        }
      };
      fetchSpaces();
    }, [])
  );

  const navigateToSpace = (space: any) => {
    if (space._id === 'personal') {
      router.push('/learning/personal');
    } else {
      // Navigate to institution intro page
      router.push(`/learning/space/${space._id}/intro`);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Learning Spaces</Text>
        <Text style={styles.headerSubtitle}>Your educational workspaces and institutions</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {spaces.map((space, index) => (
          <TouchableOpacity 
            key={space._id || index.toString()} 
            style={styles.spaceCard}
            onPress={() => navigateToSpace(space)}
            activeOpacity={0.9}
          >
            <View style={styles.cardHeader}>
              <View style={styles.logoContainer}>
                {space.logo ? (
                  <Image source={{ uri: space.logo }} style={styles.logo} />
                ) : (
                  <MaterialCommunityIcons 
                    name={space._id === 'personal' ? 'account-school' : (space.type === 'Teacher Academy' ? 'human-male-board' : 'bank')} 
                    size={32} 
                    color={colors.primary} 
                  />
                )}
              </View>
              <View style={styles.spaceInfo}>
                <Text style={styles.spaceName}>{space.name}</Text>
                <Text style={styles.spaceType}>{space.institutionType || space.type}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={24} color={colors.textTertiary} />
            </View>
            {space._id === 'personal' && (
              <Text style={styles.description} numberOfLines={2}>
                {space.description || 'Welcome to this learning space.'}
              </Text>
            )}
          </TouchableOpacity>
        ))}
        {spaces.length === 0 && !loading && (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="school-outline" size={64} color={colors.textTertiary} />
            <Text style={styles.emptyText}>You haven't joined any learning spaces yet.</Text>
          </View>
        )}
      </ScrollView>

      {/* FAB Overlay Background */}
      {showFabMenu && (
        <TouchableOpacity style={styles.fabOverlay} activeOpacity={1} onPress={() => setShowFabMenu(false)} />
      )}

      {/* FAB Menu Items */}
      {showFabMenu && (
        <View style={styles.fabMenuContainer}>
          <TouchableOpacity style={styles.fabMenuItem} onPress={() => { setShowFabMenu(false); router.push('/learning/join'); }}>
            <Text style={styles.fabMenuText}>Join Institution</Text>
            <View style={styles.fabMenuIcon}><MaterialCommunityIcons name="domain-plus" size={20} color={colors.primary} /></View>
          </TouchableOpacity>
          
          {user?.globalRole === 'Institution Admin' && (
            <TouchableOpacity style={styles.fabMenuItem} onPress={() => { setShowFabMenu(false); router.push('/learning/create-institution'); }}>
              <Text style={styles.fabMenuText}>Create Institution</Text>
              <View style={styles.fabMenuIcon}><MaterialCommunityIcons name="plus-circle" size={20} color={colors.primary} /></View>
            </TouchableOpacity>
          )}

          {user?.globalRole === 'Teacher' && (
            <TouchableOpacity style={styles.fabMenuItem} onPress={() => { setShowFabMenu(false); /* Create logic */ }}>
              <Text style={styles.fabMenuText}>Create Independent Workspace</Text>
              <View style={styles.fabMenuIcon}><MaterialCommunityIcons name="human-male-board" size={20} color={colors.primary} /></View>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Main FAB */}
      <TouchableOpacity 
        style={styles.fab} 
        activeOpacity={0.8}
        onPress={() => setShowFabMenu(!showFabMenu)}
      >
        <MaterialCommunityIcons name={showFabMenu ? "close" : "plus"} size={28} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f4f6f8',
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    paddingTop: 15,
    paddingHorizontal: 24,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    ...typography.h3,
    color: colors.primaryDark,
    fontWeight: '800',
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 4,
  },
  scrollContent: {
    padding: spacing.l,
    paddingBottom: 100,
  },
  spaceCard: {
    backgroundColor: '#ffffff',
    borderRadius: borderRadii.l,
    padding: spacing.l,
    marginBottom: spacing.m,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.s,
  },
  logoContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#f0f4f8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.m,
  },
  logo: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  spaceInfo: {
    flex: 1,
  },
  spaceName: {
    ...typography.h6,
    color: colors.textPrimary,
    fontWeight: '700',
    marginBottom: 2,
  },
  spaceType: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
  },
  description: {
    ...typography.body,
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    marginTop: spacing.xl,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.m,
    textAlign: 'center',
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.27,
    shadowRadius: 4.65,
    zIndex: 100,
  },
  fabOverlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.7)',
    zIndex: 90,
  },
  fabMenuContainer: {
    position: 'absolute',
    bottom: 96,
    right: 24,
    alignItems: 'flex-end',
    zIndex: 100,
  },
  fabMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  fabMenuText: {
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadii.s,
    marginRight: 12,
    ...typography.body,
    fontWeight: '600',
    color: colors.primaryDark,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
  },
  fabMenuIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  }
});
