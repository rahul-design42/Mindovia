import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii } from '../../../theme';
import { Card } from '../../common/Card';

export default function ActivityTimelineWidget({ title, activities, emptyMessage }: { title: string, activities: any[], emptyMessage: string }) {
  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {activities.length === 0 ? (
        <Card style={styles.emptyStateCard}>
          <MaterialCommunityIcons name="history" size={32} color={colors.border} />
          <Text style={styles.emptyStateText}>{emptyMessage}</Text>
        </Card>
      ) : (
        <Card style={{ padding: 16 }}>
          {activities.map((act, index) => (
            <View key={act._id || index} style={[styles.activityItem, index < activities.length - 1 && styles.activityBorder]}>
              <View style={styles.activityIcon}>
                <MaterialCommunityIcons name="lightning-bolt" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.activityTitle}>{act.type || act.title}</Text>
                <Text style={styles.activityDesc}>{act.description || act.message || ''}</Text>
              </View>
              <Text style={styles.activityTime}>
                {act.createdAt ? new Date(act.createdAt).toLocaleDateString() : 'Just now'}
              </Text>
            </View>
          ))}
        </Card>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
  },
  sectionTitle: {
    ...typography.h5,
    color: colors.textPrimary,
    fontWeight: '800',
    marginBottom: 16,
  },
  emptyStateCard: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  emptyStateText: {
    marginTop: 12,
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  activityItem: {
    flexDirection: 'row',
    paddingVertical: 12,
  },
  activityBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  activityIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#e3f2fd',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  activityTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  activityDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  activityTime: {
    fontSize: 12,
    color: colors.textSecondary,
  }
});
