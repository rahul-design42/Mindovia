import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii } from '../../../theme';
import { Card } from '../../common/Card';

export default function SystemHealthWidget({ healthData }: { healthData: any[] }) {
  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>System Health</Text>
      <Card style={{ padding: 16 }}>
        {healthData.map((sys, index) => {
          let iconName = 'check-circle';
          let iconColor = '#4caf50';
          
          if (sys.status === 'Warning') {
            iconName = 'alert';
            iconColor = '#ff9800';
          } else if (sys.status === 'Critical') {
            iconName = 'alert-circle';
            iconColor = '#f44336';
          }

          return (
            <View key={index} style={[styles.item, index < healthData.length - 1 && styles.border]}>
              <MaterialCommunityIcons name={iconName as any} size={24} color={iconColor} style={{ marginRight: 12 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{sys.service}</Text>
                {sys.info && <Text style={styles.info}>{sys.info}</Text>}
              </View>
              <Text style={[styles.status, { color: iconColor }]}>{sys.status}</Text>
            </View>
          );
        })}
      </Card>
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
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  border: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  info: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  status: {
    fontSize: 14,
    fontWeight: '700',
  }
});
