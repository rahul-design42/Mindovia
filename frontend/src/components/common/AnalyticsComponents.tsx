import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii } from '../../theme';

export const SectionHeader = ({ title, subtitle, rightElement }: any) => (
  <View style={styles.sectionHeader}>
    <View>
      <Text style={styles.sectionTitle}>{title}</Text>
      {subtitle && <Text style={styles.sectionSubtitle}>{subtitle}</Text>}
    </View>
    {rightElement}
  </View>
);

export const CompactCard = ({ children, style }: any) => (
  <View style={[styles.compactCard, style]}>
    {children}
  </View>
);

export const StatChip = ({ label, value, maxValue, color = colors.primary }: any) => (
  <View style={styles.statChip}>
    {maxValue !== undefined && (
      <Text style={styles.maxValueText}>/{maxValue}</Text>
    )}
    <Text style={[styles.statValue, { color }]} numberOfLines={1}>{value}</Text>
    <Text style={styles.statLabel} numberOfLines={1}>{label}</Text>
  </View>
);

export const SmallButton = ({ title, icon, onPress, variant = 'primary', color }: any) => {
  const isOutline = variant === 'outline';
  const baseColor = color || colors.primary;
  
  return (
    <TouchableOpacity 
      style={[
        styles.smallButton, 
        isOutline ? { borderColor: baseColor, borderWidth: 1 } : { backgroundColor: baseColor }
      ]} 
      onPress={onPress}
    >
      {icon && <MaterialCommunityIcons name={icon} size={10} color={isOutline ? baseColor : '#fff'} style={{ marginRight: 4 }} />}
      <Text style={[styles.smallBtnText, { color: isOutline ? baseColor : '#fff' }]}>{title}</Text>
    </TouchableOpacity>
  );
};

export const TrendIndicator = ({ value, label, isTime = false, isPercentage = false }: any) => {
  if (value === 0) return null;
  const isImproved = isTime ? value < 0 : value > 0;
  const color = isImproved ? colors.success : colors.error;
  const icon = isImproved ? 'arrow-up' : 'arrow-down';
  
  return (
    <View style={styles.trendRow}>
      <MaterialCommunityIcons name={icon} size={14} color={color} />
      <Text style={[styles.trendText, { color }]}>
        {Math.abs(value)}{isTime ? 's' : (isPercentage ? '%' : '')} {label && <Text style={{ color: colors.textSecondary }}>{label}</Text>}
      </Text>
    </View>
  );
};

export const ProgressBar = ({ progress, color = colors.primary }: any) => (
  <View style={styles.progressBarBg}>
    <View style={[styles.progressBarFill, { width: `${Math.min(100, Math.max(0, progress))}%`, backgroundColor: color }]} />
  </View>
);

export const TopicCard = ({ topic, accuracy, isStrong }: any) => (
  <View style={styles.topicRow}>
    <View style={{ flex: 1, marginRight: 12 }}>
      <Text style={styles.topicName}>{topic}</Text>
      <ProgressBar progress={accuracy} color={isStrong ? colors.success : colors.error} />
    </View>
    <Text style={[styles.topicAccuracy, { color: isStrong ? colors.success : colors.error }]}>
      {accuracy.toFixed(0)}%
    </Text>
  </View>
);

export const MetricRow = ({ label, value, trendValue, isTime }: any) => (
  <View style={styles.metricRow}>
    <Text style={styles.metricLabel}>{label}</Text>
    <View style={{ alignItems: 'flex-end' }}>
      <Text style={styles.metricValue}>{value}</Text>
      {(trendValue !== undefined && trendValue !== 0) && (
        <TrendIndicator value={trendValue} isTime={isTime} />
      )}
    </View>
  </View>
);

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  compactCard: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  statChip: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    borderRadius: borderRadii.s,
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
    marginHorizontal: 4,
    position: 'relative',
  },
  maxValueText: {
    position: 'absolute',
    top: 4,
    right: 6,
    fontSize: 9,
    fontWeight: '700',
    color: '#9ca3af',
  },
  statValue: {
    fontSize: 16,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '500',
    marginTop: 2,
  },
  smallButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    height: 30,
    borderRadius: borderRadii.s,
  },
  smallBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  trendText: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 2,
  },
  progressBarBg: {
    height: 4,
    backgroundColor: '#f0f0f0',
    borderRadius: 2,
    marginTop: 6,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  topicName: {
    fontSize: 14,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  topicAccuracy: {
    fontSize: 14,
    fontWeight: '700',
    width: 36,
    textAlign: 'right',
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.03)',
  },
  metricLabel: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  metricValue: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  }
});
