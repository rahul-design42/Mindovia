import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii, spacing } from '../../../../theme';

export default function AssignmentRulesScreen() {
  const router = useRouter();
  const [rules, setRules] = useState([
    {
      _id: '1',
      name: 'Class 10th - Science Batch',
      role: 'Student',
      targetClass: 'Class 10 (Science)',
      conditions: [{ field: 'Batch', operator: 'equals', value: 'Science' }]
    },
    {
      _id: '2',
      name: 'Morning Shift Routing',
      role: 'Student',
      targetClass: 'Morning Alpha',
      conditions: [{ field: 'Shift', operator: 'equals', value: 'Morning' }]
    }
  ]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Assignment Engine</Text>
        <View style={{ flex: 1 }} />
        <TouchableOpacity style={styles.addBtn}>
          <MaterialCommunityIcons name="plus" size={20} color="#fff" />
          <Text style={styles.addBtnText}>New Rule</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.infoBox}>
          <MaterialCommunityIcons name="information" size={24} color={colors.primary} />
          <Text style={styles.infoText}>
            Rules automatically assign members to specific classes upon approval based on the fields they submit during joining.
          </Text>
        </View>

        {rules.map(rule => (
          <View key={rule._id} style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.ruleName}>{rule.name}</Text>
              <MaterialCommunityIcons name="dots-horizontal" size={24} color={colors.textTertiary} />
            </View>
            <Text style={styles.targetClass}>Assigns to: <Text style={{ fontWeight: '700' }}>{rule.targetClass}</Text></Text>
            
            <View style={styles.conditionsContainer}>
              <Text style={styles.conditionsTitle}>Conditions (Applies to {rule.role}):</Text>
              {rule.conditions.map((cond, idx) => (
                <View key={idx} style={styles.conditionRow}>
                  <Text style={styles.condField}>{cond.field}</Text>
                  <Text style={styles.condOp}>{cond.operator}</Text>
                  <Text style={styles.condVal}>{cond.value}</Text>
                </View>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 60, paddingHorizontal: spacing.m, paddingBottom: spacing.s, backgroundColor: '#ffffff', zIndex: 11, borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { padding: spacing.xs, marginRight: spacing.s },
  headerTitle: { ...typography.h5, fontWeight: '800', color: colors.textPrimary },
  addBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 13, marginLeft: 4 },
  content: { padding: spacing.l, paddingBottom: 100 },
  infoBox: { flexDirection: 'row', backgroundColor: '#e3f2fd', padding: spacing.m, borderRadius: borderRadii.m, marginBottom: spacing.l },
  infoText: { flex: 1, marginLeft: spacing.s, color: colors.primaryDark, fontSize: 13, lineHeight: 18 },
  card: { backgroundColor: '#fff', borderRadius: borderRadii.l, padding: spacing.m, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, marginBottom: spacing.m },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  ruleName: { ...typography.h6, fontWeight: '700', color: colors.textPrimary },
  targetClass: { fontSize: 14, color: colors.primary, marginBottom: spacing.m },
  conditionsContainer: { backgroundColor: '#f8fafc', padding: spacing.m, borderRadius: borderRadii.m },
  conditionsTitle: { fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 8 },
  conditionRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 8, borderRadius: 4, borderWidth: 1, borderColor: colors.border, marginTop: 4 },
  condField: { fontSize: 13, fontWeight: '600', color: colors.textPrimary, marginRight: 8 },
  condOp: { fontSize: 12, color: colors.textSecondary, fontStyle: 'italic', marginRight: 8 },
  condVal: { fontSize: 13, fontWeight: '700', color: colors.activeState }
});
