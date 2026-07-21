import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Modal } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, typography, borderRadii, shadows } from '../../../theme';
import { Card } from '../../../components/common/Card';
import { Button } from '../../../components/common/Button';
import api from '../../../services/api';

export default function TestResultScreen() {
  const { id, attemptId } = useLocalSearchParams();
  const router = useRouter();
  
  const [attempt, setAttempt] = useState<any>(null);
  const [rankData, setRankData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showTimeline, setShowTimeline] = useState(false);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        if (!attemptId) return;
        const res = await api.get(`/upsc/attempts/${attemptId}/analytics`);
        const { attempt, result, rankData } = res.data.data;
        
        setAttempt({
          ...attempt,
          score: result.totalScore,
          correctCount: result.correctCount,
          incorrectCount: result.incorrectCount,
          skippedCount: result.skippedCount,
          isPublished: result.published,
          isEvaluated: result.isEvaluated
        });
        setRankData(rankData);
      } catch (err) {
        console.error('Error fetching analytics:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchAnalytics();
  }, [attemptId]);

  if (loading || !attempt) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const exam = attempt.examId;
  const isInstitution = attempt.sessionType === 'INSTITUTION';
  
  // Handling Results Withheld / Pending Evaluation
  if (!attempt.isPublished) {
    return (
      <View style={[styles.container, { justifyContent: 'center', padding: 20 }]}>
         <View style={{alignItems: 'center', marginBottom: 32}}>
             <MaterialCommunityIcons name="clock-fast" size={64} color={colors.primary} />
             <Text style={[typography.h2, {marginTop: 16, textAlign: 'center'}]}>Results Pending</Text>
             <Text style={[typography.body, {color: colors.textSecondary, textAlign: 'center', marginTop: 8}]}>
                 {attempt.isEvaluated 
                     ? "Your exam results are currently withheld by the institution and will be published soon."
                     : "Your descriptive answers are currently being evaluated by your teacher. You will be notified once the results are published."}
             </Text>
         </View>
         <Button title="Back to Dashboard" onPress={() => router.replace('/(tabs)/learning')} />
      </View>
    );
  }

  const totalQuestions = exam.totalQuestions || 100;
  const totalMarks = exam.totalMarks || 200;
  
  const score = attempt.score !== undefined ? attempt.score : 0;
  const correct = attempt.correctCount || 0;
  const wrong = attempt.incorrectCount || 0;
  const skipped = attempt.skippedCount || 0;
  const answered = correct + wrong;
  
  const safeScore = Math.max(0, score);
  const percentage = totalMarks > 0 ? ((safeScore / totalMarks) * 100).toFixed(1) : '0.0';
  const accuracy = answered > 0 ? ((correct / answered) * 100).toFixed(1) : '0.0';

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollContent} bounces={false}>
        <LinearGradient
          colors={['#03045e', '#0077b6']}
          style={styles.headerSection}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.headerTop}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
            </TouchableOpacity>
            <View style={styles.headerTextContainer}>
              <Text style={styles.headerSubtitle}>Test Completed</Text>
              <Text style={styles.headerTitle}>{exam.title}</Text>
            </View>
            <View style={styles.submittedBadge}>
              <Text style={styles.submittedText}>Submitted</Text>
            </View>
          </View>

          <View style={styles.scoreCircleContainer}>
            <View style={styles.scoreCircleOuter}>
              <View style={styles.scoreCircleInner}>
                <Text style={styles.scoreNum}>{safeScore}</Text>
                <Text style={styles.scoreDenom}>/ {totalMarks}</Text>
              </View>
            </View>
          </View>

          <Text style={styles.percentageText}>{percentage}%</Text>
          <Text style={styles.percentageLabel}>Score Percentage</Text>

          <View style={styles.statsPillRow}>
            {isInstitution && rankData ? (
                <>
                    <View style={styles.statPill}>
                      <MaterialCommunityIcons name="trophy-outline" size={16} color="#fca311" />
                      <Text style={styles.statPillText}>#{rankData.rank} Rank</Text>
                    </View>
                    <View style={styles.statPill}>
                      <MaterialCommunityIcons name="chart-bell-curve-cumulative" size={16} color="#48cae4" />
                      <Text style={styles.statPillText}>{rankData.percentile} %ile</Text>
                    </View>
                </>
            ) : null}
            <View style={styles.statPill}>
              <MaterialCommunityIcons name="target" size={16} color={colors.success} />
              <Text style={styles.statPillText}>{accuracy}% Accuracy</Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.bottomSection}>
          <Text style={styles.sectionTitle}>Performance Overview</Text>
          <View style={styles.overviewGrid}>
            <Card style={styles.overviewCard}>
              <View style={[styles.overviewIcon, {borderColor:colors.success}]}><MaterialCommunityIcons name="check-circle-outline" size={24} color={colors.success}/></View>
              <Text style={styles.overviewNum}>{correct}</Text>
              <Text style={styles.overviewLabel}>Correct</Text>
            </Card>
            <Card style={styles.overviewCard}>
              <View style={[styles.overviewIcon, {borderColor:colors.error}]}><MaterialCommunityIcons name="close-circle-outline" size={24} color={colors.error}/></View>
              <Text style={styles.overviewNum}>{wrong}</Text>
              <Text style={styles.overviewLabel}>Wrong</Text>
            </Card>
            <Card style={styles.overviewCard}>
              <View style={[styles.overviewIcon, {borderColor:'#a0a0a0'}]}><MaterialCommunityIcons name="minus-circle-outline" size={24} color="#a0a0a0"/></View>
              <Text style={styles.overviewNum}>{skipped}</Text>
              <Text style={styles.overviewLabel}>Skipped</Text>
            </Card>
            <Card style={styles.overviewCard}>
              <View style={[styles.overviewIcon, {borderColor:colors.primary}]}><MaterialCommunityIcons name="clock-outline" size={24} color={colors.primary}/></View>
              <Text style={styles.overviewNum}>{exam.durationMinutes} m</Text>
              <Text style={styles.overviewLabel}>Time Limit</Text>
            </Card>
          </View>

          {isInstitution && rankData && (
              <>
                 <Text style={styles.sectionTitle}>Class Standing</Text>
                 <Card style={styles.insightCard}>
                     <View style={[styles.insightIconBox, {backgroundColor:'rgba(252, 163, 17, 0.15)'}]}>
                       <MaterialCommunityIcons name="podium" size={20} color="#fca311" />
                     </View>
                     <View style={{flex:1}}>
                       <Text style={styles.insightTitle}>Topper Score: {rankData.topperScore}</Text>
                       <Text style={styles.insightDesc}>You are {rankData.topperScore - safeScore} marks behind the class topper.</Text>
                     </View>
                 </Card>
              </>
          )}
          
          {attempt.integrityEvents && (
              <>
                  <Text style={styles.sectionTitle}>Exam Integrity</Text>
                  <Card style={styles.insightCard}>
                      <View style={[styles.insightIconBox, {backgroundColor: attempt.integrityEvents.length > 0 ? '#fee2e2' : '#dcfce7'}]}>
                        <MaterialCommunityIcons name={attempt.integrityEvents.length > 0 ? "shield-alert" : "shield-check"} size={20} color={attempt.integrityEvents.length > 0 ? '#ef4444' : '#10b981'} />
                      </View>
                      <View style={{flex:1}}>
                        <Text style={styles.insightTitle}>{attempt.integrityEvents.length > 0 ? 'Events Recorded' : 'No Events Recorded'}</Text>
                        <Text style={styles.insightDesc}>
                           {attempt.integrityEvents.length > 0 ? 
                               `${attempt.integrityEvents.length} Checks Triggered.\nTotal Background Time: ${attempt.integrityEvents.reduce((acc: number, cur: any) => acc + (cur.durationSeconds || 0), 0)} seconds` 
                             : 'No violations detected during this attempt.'}
                        </Text>
                      </View>
                      {attempt.integrityEvents.length > 0 && (
                        <TouchableOpacity style={{marginLeft: 12, padding: 8}} onPress={() => setShowTimeline(true)}>
                          <Text style={{color: '#3b82f6', fontWeight: '600', fontSize: 12}}>View Details →</Text>
                        </TouchableOpacity>
                      )}
                  </Card>
              </>
          )}

          <Text style={styles.sectionTitle}>Insights & Recommendations</Text>
          {[
            {icon:'target', color:colors.primary, title:'Accuracy Analysis', desc:`You answered correctly ${accuracy}% of the time.`},
            {icon:'alert-circle-outline', color:colors.error, title:'Negative Marking Impact', desc:`You lost ${Math.abs(wrong * (exam.sections?.[0]?.negativeMarks || 0)).toFixed(2)} marks due to incorrect answers.`},
          ].map((insight, i) => (
            <Card key={i} style={styles.insightCard}>
              <View style={[styles.insightIconBox, {backgroundColor:`${insight.color}15`}]}>
                <MaterialCommunityIcons name={insight.icon as any} size={20} color={insight.color} />
              </View>
              <View style={{flex:1}}>
                <Text style={styles.insightTitle}>{insight.title}</Text>
                <Text style={styles.insightDesc}>{insight.desc}</Text>
              </View>
            </Card>
          ))}
          <View style={{height:40}}/>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button title="View Solutions" onPress={() => router.push(`/test/${id}/review?attemptId=${attemptId || ''}`)} style={{marginBottom:12}} />
        <View style={styles.footerBottomRow}>
          {!isInstitution && <Button title="Retake Test" variant="outline" onPress={() => router.push(`/test/${id}/instructions`)} style={{flex:1, marginRight:8}} />}
          <Button title="Back to Exams" variant="outline" onPress={() => router.replace('/learning/personal?tab=My Exams')} style={{flex:1, marginLeft:!isInstitution ? 8 : 0}} />
        </View>
      </View>

      {attempt.integrityEvents && (
        <Modal visible={showTimeline} animationType="slide" transparent={true} onRequestClose={() => setShowTimeline(false)}>
          <View style={{flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end'}}>
            <View style={{backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '80%'}}>
              <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20}}>
                <Text style={{...typography.h3, color: colors.primaryDark}}>Integrity Timeline</Text>
                <TouchableOpacity onPress={() => setShowTimeline(false)}>
                  <MaterialCommunityIcons name="close" size={24} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
              <ScrollView>
                {attempt.integrityEvents.map((evt: any, idx: number) => (
                  <View key={idx} style={{flexDirection: 'row', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#f3f4f6'}}>
                    <Text style={{width: 80, color: colors.textSecondary, fontSize: 13, fontWeight: '500'}}>
                      {new Date(evt.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    </Text>
                    <View style={{flex: 1, paddingHorizontal: 16}}>
                      <Text style={{color: colors.textPrimary, fontWeight: '600', fontSize: 14}}>
                        {evt.type === 'APP_BACKGROUND' ? 'App moved to background' : evt.type}
                      </Text>
                    </View>
                    {evt.durationSeconds !== undefined && (
                      <Text style={{color: colors.textSecondary, fontSize: 13}}>{evt.durationSeconds} sec</Text>
                    )}
                  </View>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { flex: 1 },
  headerSection: {
    paddingTop: 50, paddingHorizontal: 20, paddingBottom: 40,
    borderBottomLeftRadius: 32, borderBottomRightRadius: 32,
  },
  headerTop: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 32 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  headerTextContainer: { flex: 1 },
  headerSubtitle: { ...typography.caption, color: 'rgba(255,255,255,0.7)', marginBottom: 4 },
  headerTitle: { ...typography.body, color: '#fff', fontWeight: '700' },
  submittedBadge: { backgroundColor: 'rgba(0,200,83,0.2)', borderWidth: 1, borderColor: colors.success, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  submittedText: { ...typography.caption, color: colors.success, fontWeight: '700' },
  scoreCircleContainer: { alignItems: 'center', marginBottom: 24 },
  scoreCircleOuter: { width: 160, height: 160, borderRadius: 80, borderWidth: 8, borderColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', borderTopColor: '#48cae4', transform:[{rotate:'45deg'}] },
  scoreCircleInner: { transform:[{rotate:'-45deg'}], alignItems: 'center' },
  scoreNum: { ...typography.h1, color: '#fff', fontSize: 40 },
  scoreDenom: { ...typography.caption, color: 'rgba(255,255,255,0.7)' },
  percentageText: { ...typography.h2, color: '#fff', textAlign: 'center', marginBottom: 4 },
  percentageLabel: { ...typography.caption, color: 'rgba(255,255,255,0.7)', textAlign: 'center', marginBottom: 24 },
  statsPillRow: { flexDirection: 'row', justifyContent: 'center' },
  statPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, marginHorizontal: 6 },
  statPillText: { ...typography.caption, color: '#fff', fontWeight: '600', marginLeft: 6 },
  bottomSection: { padding: 20, marginTop: -20 },
  sectionTitle: { ...typography.subtitle, color: colors.primaryDark, fontWeight: '700', marginBottom: 16, marginTop: 16 },
  overviewGrid: { flexDirection: 'row', justifyContent: 'space-between' },
  overviewCard: { width: '23%', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 4 },
  overviewIcon: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  overviewNum: { ...typography.body, fontWeight: '700', color: colors.primaryDark, marginBottom: 4 },
  overviewLabel: { ...typography.caption, fontSize: 10, color: colors.textSecondary },
  insightCard: { flexDirection: 'row', alignItems: 'center', padding: 16, marginBottom: 12 },
  insightIconBox: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  insightTitle: { ...typography.body, color: colors.primaryDark, fontWeight: '600', marginBottom: 4 },
  insightDesc: { ...typography.caption, color: colors.textSecondary },
  footer: { backgroundColor: '#fff', padding: 20, borderTopWidth: 1, borderTopColor: colors.border, ...shadows.medium },
  footerBottomRow: { flexDirection: 'row', justifyContent: 'space-between' }
});
