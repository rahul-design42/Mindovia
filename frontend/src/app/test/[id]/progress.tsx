import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors, spacing } from '../../../theme';
import api from '../../../services/api';
import { 
  CompactCard, 
  StatChip, 
  SmallButton, 
  TrendIndicator, 
  TopicCard,
  SectionHeader 
} from '../../../components/common/AnalyticsComponents';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function ExamProgressScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    const fetchProgress = async () => {
      try {
        const res = await api.get(`/upsc/exams/${id}/progress`);
        if (res.data?.success) {
          setData(res.data.data);
        }
      } catch (err) {
        console.error('Failed to fetch progress:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchProgress();
  }, [id]);

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!data || data.totalAttempts === 0) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', padding: 20 }]}>
        <MaterialCommunityIcons name="chart-box-outline" size={48} color={colors.textTertiary} />
        <Text style={{ fontSize: 16, fontWeight: '600', color: colors.textSecondary, marginTop: 12 }}>No attempts yet.</Text>
        <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center', marginTop: 4, marginBottom: 20 }}>
          Attempt your first exam to begin tracking progress.
        </Text>
        <SmallButton title="Start Exam" icon="play-circle-outline" onPress={() => router.replace(`/test/${id}/instructions`)} />
      </View>
    );
  }

  const { totalAttempts, bestScore, history, strongTopics, weakTopics, insights } = data;
  
  const avgScore = history.length > 0 ? (history.reduce((a:any, b:any) => a + b.totalScore, 0) / history.length).toFixed(1) : 0;
  const avgAcc = history.length > 0 ? (history.reduce((a:any, b:any) => a + b.accuracyPercentage, 0) / history.length).toFixed(1) : 0;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconButton}>
          <MaterialCommunityIcons name="arrow-left" size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={{ fontSize: 22, fontWeight: '700', color: colors.textPrimary }}>Lifetime Progress</Text>
          <Text style={{ fontSize: 13, color: colors.textSecondary }}>{totalAttempts} Attempts</Text>
        </View>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={{ padding: 16 }}>
        
        {/* Top Summary Row */}
        <View style={{ flexDirection: 'row', marginBottom: 16 }}>
          <StatChip label="Average" value={`${avgScore}`} />
          <StatChip label="Best" value={`${bestScore}`} color={colors.success} />
          <StatChip label="Avg Accuracy" value={`${avgAcc}%`} />
        </View>

        {/* AI Insights */}
        {insights && insights.length > 0 && (
          <View style={styles.insightsBox}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
              <Text style={{ fontSize: 14, color: '#4a148c', fontWeight: '700' }}>✨ AI Insights</Text>
            </View>
            {insights.map((insight: string, idx: number) => (
              <View key={idx} style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 4 }}>
                <Text style={{ fontSize: 13, color: '#4a148c', marginRight: 6 }}>•</Text>
                <Text style={{ fontSize: 13, color: '#4a148c', flex: 1 }}>{insight}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Topic Analysis */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 }}>
          <CompactCard style={{ flex: 1, marginRight: 8, padding: 12 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.success, marginBottom: 8 }}>Strong Topics</Text>
            {strongTopics.length > 0 ? strongTopics.map((t: any, idx: number) => (
              <TopicCard key={idx} topic={t.topic} accuracy={t.accuracy} isStrong={true} />
            )) : <Text style={{ fontSize: 12, color: colors.textSecondary }}>No strong topics yet.</Text>}
          </CompactCard>

          <CompactCard style={{ flex: 1, marginLeft: 8, padding: 12 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.error, marginBottom: 8 }}>Weak Topics</Text>
            {weakTopics.length > 0 ? weakTopics.map((t: any, idx: number) => (
              <TopicCard key={idx} topic={t.topic} accuracy={t.accuracy} isStrong={false} />
            )) : <Text style={{ fontSize: 12, color: colors.textSecondary }}>No weak topics yet.</Text>}
          </CompactCard>
        </View>

        {/* Attempt History */}
        <SectionHeader title="Attempt History" />
        
        {history.map((h: any, idx: number) => (
          <CompactCard key={h._id} style={{ padding: 12, marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <View>
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.textPrimary }}>Attempt {h.attemptNumber}</Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>{new Date(h.date).toLocaleDateString()}</Text>
              </View>
              <SmallButton 
                title="Results →" 
                variant="outline"
                onPress={() => router.push(`/test/${id}/result?attemptId=${h.attemptId}`)}
              />
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
              <View>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.primary }}>{h.totalScore}</Text>
                <TrendIndicator value={h.scoreDiff} label="Score" />
              </View>
              <View>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.textPrimary }}>{h.accuracyPercentage}%</Text>
                <TrendIndicator value={h.accuracyDiff} label="Accuracy" isPercentage={true} />
              </View>
              <View>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.textPrimary }}>{Math.round(h.timeTakenSeconds / 60)}m {h.timeTakenSeconds % 60}s</Text>
                <TrendIndicator value={h.timeDiff} label="faster" isTime={true} />
              </View>
            </View>
            
            <View style={{ flexDirection: 'row', paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.03)' }}>
              <Text style={styles.smallStat}><Text style={{color: colors.success}}>●</Text> {h.correctCount} Correct</Text>
              <Text style={styles.smallStat}><Text style={{color: colors.error}}>●</Text> {h.incorrectCount} Wrong</Text>
              <Text style={styles.smallStat}><Text style={{color: '#a0a0a0'}}>●</Text> {h.skippedCount} Skipped</Text>
            </View>
          </CompactCard>
        ))}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingTop: 50,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  iconButton: {
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: { flex: 1 },
  insightsBox: {
    backgroundColor: '#f3e5f5',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  smallStat: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '500',
    marginRight: 12,
  }
});
