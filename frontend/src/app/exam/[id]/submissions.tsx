import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, FlatList } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii, shadows } from '../../../theme';
import { Card } from '../../../components/common/Card';
import { Button } from '../../../components/common/Button';
import api from '../../../services/api';

export default function ExamSubmissionsScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  
  const [exam, setExam] = useState<any>(null);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [examRes, submissionsRes] = await Promise.all([
            api.get(`/upsc/exams/${id}`),
            api.get(`/upsc/exams/${id}/submissions`)
        ]);
        
        setExam(examRes.data.data);
        setData(submissionsRes.data.data);
      } catch (err) {
        console.error('Error fetching submissions:', err);
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchData();
  }, [id]);

  if (loading || !data || !exam) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const { results, summary } = data;

  const renderStudentRow = ({ item }: { item: any }) => (
      <TouchableOpacity 
          style={styles.studentCard} 
          onPress={() => router.push(`/exam/${id}/evaluate/${item.attemptId}`)}
      >
          <View style={styles.studentAvatar}>
              <Text style={styles.avatarText}>{item.userId?.name ? item.userId.name.charAt(0).toUpperCase() : 'U'}</Text>
          </View>
          <View style={{ flex: 1, marginLeft: 16 }}>
              <Text style={styles.studentName}>{item.userId?.name || 'Unknown Student'}</Text>
              <Text style={styles.studentEmail}>{item.userId?.email || 'N/A'}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.scoreText}>{item.totalScore} / {exam.totalMarks}</Text>
              {item.isEvaluated ? (
                  <View style={styles.statusBadgeEval}>
                      <Text style={styles.statusBadgeTextEval}>Evaluated</Text>
                  </View>
              ) : (
                  <View style={styles.statusBadgePend}>
                      <Text style={styles.statusBadgeTextPend}>Pending Eval</Text>
                  </View>
              )}
          </View>
      </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle} numberOfLines={1}>{exam.title}</Text>
              <Text style={styles.headerSubtitle}>Class Submissions</Text>
          </View>
      </View>
      
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20 }}>
          <Text style={styles.sectionTitle}>Dashboard Overview</Text>
          <View style={styles.statsGrid}>
              <Card style={styles.statCard}>
                  <MaterialCommunityIcons name="account-group" size={24} color={colors.primary} style={{marginBottom:8}}/>
                  <Text style={styles.statNum}>{summary.totalSubmissions}</Text>
                  <Text style={styles.statLabel}>Total Submissions</Text>
              </Card>
              <Card style={styles.statCard}>
                  <MaterialCommunityIcons name="file-document-edit" size={24} color={colors.error} style={{marginBottom:8}}/>
                  <Text style={[styles.statNum, {color: colors.error}]}>{summary.pendingEvaluations}</Text>
                  <Text style={styles.statLabel}>Pending Eval</Text>
              </Card>
              <Card style={styles.statCard}>
                  <MaterialCommunityIcons name="chart-bar" size={24} color="#fca311" style={{marginBottom:8}}/>
                  <Text style={[styles.statNum, {color: '#fca311'}]}>{summary.averageScore.toFixed(1)}</Text>
                  <Text style={styles.statLabel}>Avg Score</Text>
              </Card>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, marginBottom: 16 }}>
              <Text style={styles.sectionTitle}>Student Submissions</Text>
              <Button title="Export CSV" variant="outline" onPress={() => {}} />
          </View>

          {results.length === 0 ? (
              <View style={styles.emptyBox}>
                  <MaterialCommunityIcons name="inbox-outline" size={48} color={colors.border} />
                  <Text style={styles.emptyText}>No submissions yet.</Text>
              </View>
          ) : (
              results.map((item: any, idx: number) => (
                  <View key={item._id || idx}>
                      {renderStudentRow({ item })}
                  </View>
              ))
          )}
          
          <View style={{height:40}}/>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { 
      flexDirection: 'row', alignItems: 'center', padding: 20, paddingTop: 50, 
      backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border 
  },
  backBtn: { marginRight: 16 },
  headerTitle: { ...typography.h3, color: colors.textPrimary },
  headerSubtitle: { ...typography.caption, color: colors.textSecondary },
  
  sectionTitle: { ...typography.subtitle, color: colors.primaryDark, fontWeight: '700', marginBottom: 16 },
  statsGrid: { flexDirection: 'row', justifyContent: 'space-between' },
  statCard: { width: '31%', padding: 16, alignItems: 'center' },
  statNum: { ...typography.h3, color: colors.primaryDark, marginBottom: 4 },
  statLabel: { ...typography.caption, fontSize: 10, color: colors.textSecondary, textAlign: 'center' },
  
  studentCard: { 
      flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', 
      padding: 16, borderRadius: borderRadii.m, marginBottom: 12, 
      borderWidth: 1, borderColor: colors.border, ...shadows.small 
  },
  studentAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#f0f9ff', justifyContent: 'center', alignItems: 'center' },
  avatarText: { ...typography.subtitle, color: colors.primary, fontWeight: '700' },
  studentName: { ...typography.body, color: colors.textPrimary, fontWeight: '600' },
  studentEmail: { ...typography.caption, color: colors.textSecondary },
  scoreText: { ...typography.body, color: colors.primaryDark, fontWeight: '700', marginBottom: 4 },
  
  statusBadgeEval: { backgroundColor: 'rgba(76, 175, 80, 0.1)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  statusBadgeTextEval: { ...typography.caption, fontSize: 10, color: colors.success, fontWeight: '700' },
  statusBadgePend: { backgroundColor: 'rgba(244, 67, 54, 0.1)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  statusBadgeTextPend: { ...typography.caption, fontSize: 10, color: colors.error, fontWeight: '700' },
  
  emptyBox: { alignItems: 'center', justifyContent: 'center', padding: 40, backgroundColor: '#fff', borderRadius: borderRadii.m, borderWidth: 1, borderColor: colors.border },
  emptyText: { ...typography.body, color: colors.textSecondary, marginTop: 12 }
});
