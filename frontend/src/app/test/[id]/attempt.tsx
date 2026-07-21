// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Dimensions, Modal, ActivityIndicator, BackHandler, AppState, KeyboardAvoidingView, Platform } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { useLocalSearchParams, useRouter, useNavigation, Stack } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii, shadows } from '../../../theme';
import { Card } from '../../../components/common/Card';
import { Button } from '../../../components/common/Button';
import QuestionRenderer from '../../../components/QuestionRenderer';
import DescriptiveAnswerInput from '../../../components/exam/DescriptiveAnswerInput';
import api from '../../../services/api';

const { width, height } = Dimensions.get('window');

const APP_BLUE = '#4f46e5';
const APP_BLUE_LIGHT = '#eef2ff';
const APP_PURPLE = '#a855f7';
const APP_PURPLE_LIGHT = '#f3e8ff';
const YELLOW_WARNING = '#f59e0b';
const YELLOW_LIGHT = '#fef3c7';
const GREEN_SUCCESS = '#10b981';
const RED_ERROR = '#ef4444';
const ORANGE_WARNING = '#f59e0b';
const GREY_LIGHT = '#e2e8f0';

export default function ExamAttemptScreen() {
  const { id, attemptId } = useLocalSearchParams();
  const router = useRouter();

  const [exam, setExam] = useState<any>(null);
  const [sections, setSections] = useState<any[]>([]);
  const [questions, setQuestions] = useState<any[]>([]);
  
  const [currentIndex, setCurrentIndex] = useState(0);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [activeSubsectionId, setActiveSubsectionId] = useState<string | null>(null);
  
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const [descriptiveAnswers, setDescriptiveAnswers] = useState<Record<string, string>>({});
  const [answerAttachments, setAnswerAttachments] = useState<Record<string, any[]>>({});
  const [qStatus, setQStatus] = useState<Record<string, string>>({});
  
  const [integrityEvents, setIntegrityEvents] = useState<any[]>([]);
  const [showWarningModal, setShowWarningModal] = useState(false);
  
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [showPalette, setShowPalette] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [forceSaveCounter, setForceSaveCounter] = useState(0);

  const prevSectionIdRef = React.useRef<string | null>(null);
  const isSubmittingRef = React.useRef(false);
  const endTimeRef = React.useRef<number | null>(null);
  const backgroundStartTimeRef = React.useRef<number | null>(null);
  const navigation = useNavigation();

  useEffect(() => {
    const handleBeforeRemove = (e: any) => {
      if (isSubmittingRef.current) return;
      e.preventDefault();
      setShowExitConfirm(true);
    };
    navigation.addListener('beforeRemove', handleBeforeRemove);
    return () => navigation.removeListener('beforeRemove', handleBeforeRemove);
  }, [navigation]);

  useEffect(() => {
    const onBackPress = () => {
      if (isSubmittingRef.current) return false;
      setShowExitConfirm(true);
      return true; 
    };
    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', async nextAppState => {
      if (nextAppState.match(/inactive|background/) && attemptId) {
         backgroundStartTimeRef.current = Date.now();
      } else if (nextAppState === 'active' && attemptId && backgroundStartTimeRef.current) {
         const duration = Math.floor((Date.now() - backgroundStartTimeRef.current) / 1000);
         const timestamp = new Date(backgroundStartTimeRef.current).toISOString();
         backgroundStartTimeRef.current = null;
         
         const newEvent = { type: 'APP_BACKGROUND', timestamp, durationSeconds: duration };
         setIntegrityEvents(prev => [...prev, newEvent]);

         try {
           await api.post(`/upsc/attempts/${attemptId}/integrity-event`, newEvent);
         } catch(e) {}
         
         setShowWarningModal(true);
      }
    });
    return () => subscription.remove();
  }, [attemptId]);

  useEffect(() => {
    const fetchExamData = async () => {
      try {
        const isPractice = id === attemptId;
        const [examRes, attemptRes] = await Promise.all([
          isPractice ? Promise.resolve(null) : api.get(`/upsc/exams/${id}`),
          attemptId ? api.get(`/upsc/attempts/${attemptId}`) : Promise.resolve(null)
        ]);
        
        const examData = examRes?.data?.data;
        const attemptData = attemptRes?.data?.data;
        setExam(examData || { title: 'Practice Session', durationMinutes: 60 });

        let flatQuestions: any[] = [];
        let parsedSections: any[] = [];

        if (examData) {
          if (examData.sections && examData.sections.length > 0) {
            parsedSections = examData.sections;
            setSections(parsedSections);
            
            parsedSections.forEach((sec: any) => {
              if (sec.subsections && sec.subsections.length > 0) {
                sec.subsections.forEach((sub: any) => {
                  (sub.questions || []).forEach(q => {
                     flatQuestions.push({...q, _sectionTitle: sec.title, _sectionId: sec._id || sec.sectionId, _subsectionTitle: sub.title, _subsectionId: sub._id || sub.sectionId});
                  });
                });
              }
              (sec.questions || []).forEach(q => {
                  flatQuestions.push({...q, _sectionTitle: sec.title, _sectionId: sec._id || sec.sectionId, _subsectionTitle: null, _subsectionId: null});
              });
            });
          } else if (examData.questions) {
            flatQuestions = examData.questions;
          }
        } else if (isPractice && attemptData?.resolvedQuestionOrder) {
          flatQuestions = attemptData.resolvedQuestionOrder;
        }
        
        setQuestions(flatQuestions);
        
        if (flatQuestions.length > 0) {
            setActiveSectionId(flatQuestions[0]._sectionId || null);
            setActiveSubsectionId(flatQuestions[0]._subsectionId || null);
        }
        
        if (attemptData && attemptData.integrityEvents) {
            setIntegrityEvents(attemptData.integrityEvents);
        }

        const loadedAnswers: Record<string, string | null> = {};
        const loadedDesc: Record<string, string> = {};
        const loadedAtt: Record<string, any[]> = {};
        const loadedStatus: Record<string, string> = {};

        if (attemptData && attemptData.answers) {
          attemptData.answers.forEach((ans: any) => {
            loadedAnswers[ans.questionId] = ans.selectedOption;
            if (ans.descriptiveAnswer) loadedDesc[ans.questionId] = ans.descriptiveAnswer;
            if (ans.attachments) loadedAtt[ans.questionId] = ans.attachments;
            loadedStatus[ans.questionId] = ans.status;
          });
        } else {
          flatQuestions.forEach(q => {
            loadedStatus[q._id || q.questionId] = 'not_visited';
          });
          if (flatQuestions.length > 0) {
            loadedStatus[flatQuestions[0]._id || flatQuestions[0].questionId] = 'not_answered';
          }
        }

        setAnswers(loadedAnswers);
        setDescriptiveAnswers(loadedDesc);
        setAnswerAttachments(loadedAtt);
        setQStatus(loadedStatus);

        if (attemptData && attemptData.scheduledEndTime) {
          endTimeRef.current = new Date(attemptData.scheduledEndTime).getTime();
        } else if (attemptData) {
          const start = new Date(attemptData.startTime).getTime();
          const durationMs = (examData?.durationMinutes || 60) * 60000;
          endTimeRef.current = start + durationMs;
        }

        if (endTimeRef.current) {
          const remaining = Math.max(0, Math.floor((endTimeRef.current - Date.now()) / 1000));
          setTimeLeft(remaining);
        }

      } catch (err) {
        console.error('Error fetching exam attempt data:', err);
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchExamData();
  }, [id, attemptId]);

  useEffect(() => {
    if (loading || !endTimeRef.current) return;
    const timerId = setInterval(() => {
      const remaining = Math.max(0, Math.floor((endTimeRef.current! - Date.now()) / 1000));
      setTimeLeft(remaining);
      if (remaining <= 0) {
        clearInterval(timerId);
        if (!isSubmittingRef.current) {
            submitTest();
        }
      }
    }, 1000);
    return () => clearInterval(timerId);
  }, [loading]);

  // Sync active section/subsection when currentIndex changes
  useEffect(() => {
      if (questions.length > 0 && questions[currentIndex]) {
          const q = questions[currentIndex];
          if (q._sectionId) setActiveSectionId(q._sectionId);
          if (q._subsectionId !== undefined) setActiveSubsectionId(q._subsectionId);
      }
  }, [currentIndex, questions]);

  const handleShowSubmit = () => {
    setForceSaveCounter(c => c + 1);
    setTimeout(() => {
      setShowPalette(false);
      setShowSubmitConfirm(true);
    }, 50);
  };

  const currentQ = questions[currentIndex];

  const updateAnswerStatus = async (qId: string, option: string | null, status: string, desc?: string, atts?: any[]) => {
    setAnswers(prev => ({ ...prev, [qId]: option }));
    if (desc !== undefined) setDescriptiveAnswers(prev => ({ ...prev, [qId]: desc }));
    if (atts !== undefined) setAnswerAttachments(prev => ({ ...prev, [qId]: atts }));
    setQStatus(prev => ({ ...prev, [qId]: status }));
    
    if (attemptId) {
      try {
        await api.put(`/upsc/attempts/${attemptId}/answer`, {
          questionId: qId,
          selectedOption: option,
          descriptiveAnswer: desc,
          attachments: atts,
          status: status
        });
      } catch (err) {
        console.error('Autosave failed:', err);
      }
    }
  };

  const handleSelectOption = (optId: string) => {
    const qId = currentQ._id || currentQ.questionId;
    if (currentQ.questionType === 'MULTIPLE_CORRECT') {
      let currentArr = answers[qId] ? answers[qId].split(',') : [];
      if (currentArr.includes(optId)) {
        currentArr = currentArr.filter((id: string) => id !== optId);
      } else {
        currentArr.push(optId);
      }
      currentArr.sort();
      const newStr = currentArr.join(',');
      const status = newStr.length > 0 ? 'answered' : 'not_answered';
      updateAnswerStatus(qId, newStr.length > 0 ? newStr : null, status);
    } else {
      updateAnswerStatus(qId, optId, 'answered');
    }
  };

  const handleClearResponse = () => {
    const qId = currentQ._id || currentQ.questionId;
    updateAnswerStatus(qId, null, 'not_answered');
  };

  const handleMarkReview = () => {
    const qId = currentQ._id || currentQ.questionId;
    const currentAns = answers[qId];
    const isMarked = qStatus[qId] === 'marked_for_review';
    const newStatus = isMarked ? (currentAns ? 'answered' : 'not_answered') : 'marked_for_review';
    updateAnswerStatus(qId, currentAns || null, newStatus);
  };

  const goToNext = () => {
    const qId = currentQ._id || currentQ.questionId;
    if (qStatus[qId] === 'not_visited') {
      updateAnswerStatus(qId, null, 'not_answered');
    }
    
    if (currentIndex < questions.length - 1) {
      const nextQId = questions[currentIndex + 1]._id || questions[currentIndex + 1].questionId;
      if (qStatus[nextQId] === 'not_visited') {
        setQStatus(prev => ({ ...prev, [nextQId]: 'not_answered' }));
      }
      setCurrentIndex(currentIndex + 1);
    }
  };

  const goToPrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const jumpToQuestion = (index: number) => {
    const nextQId = questions[index]._id || questions[index].questionId;
    if (qStatus[nextQId] === 'not_visited') {
      setQStatus(prev => ({ ...prev, [nextQId]: 'not_answered' }));
    }
    setCurrentIndex(index);
    setShowPalette(false);
  };
  
  const jumpToSection = (secId: string) => {
      const idx = questions.findIndex(q => q._sectionId === secId);
      if (idx !== -1) jumpToQuestion(idx);
  }
  
  const jumpToSubsection = (subId: string) => {
      const idx = questions.findIndex(q => q._subsectionId === subId);
      if (idx !== -1) jumpToQuestion(idx);
  }

  const submitTest = async () => {
    try {
      setShowSubmitConfirm(false);
      setShowExitConfirm(false);
      setLoading(true);
      isSubmittingRef.current = true;
      if (attemptId) {
        await api.post(`/upsc/attempts/${attemptId}/submit`);
      }
      
      if (id === attemptId) {
        router.replace(`/learning/personal`);
      } else {
        router.replace(`/test/${id}/result?attemptId=${attemptId || ''}`);
      }
    } catch (err) {
      console.error('Submit failed:', err);
      setLoading(false);
      isSubmittingRef.current = false;
    }
  };

  if (loading || !exam || questions.length === 0) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const stats = { answered: 0, not_answered: 0, marked_for_review: 0, not_visited: 0 };
  Object.values(qStatus).forEach(s => {
    if (stats[s as keyof typeof stats] !== undefined) {
      stats[s as keyof typeof stats]++;
    }
  });

  const renderPaletteModal = () => (
    <Modal visible={showPalette} transparent animationType="slide">
      <View style={styles.modalBackdrop}>
        <TouchableOpacity style={{ flex: 1 }} onPress={() => setShowPalette(false)} />
        <View style={styles.paletteContainer}>
          <View style={styles.paletteHeader}>
            <Text style={styles.paletteTitle}>Question Palette</Text>
            <TouchableOpacity style={styles.closeBtn} onPress={() => setShowPalette(false)}>
              <MaterialCommunityIcons name="close" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.paletteStatsGrid}>
            <View style={styles.paletteStatBox}>
              <View style={[styles.statDot, { backgroundColor: GREEN_SUCCESS }]} />
              <Text style={styles.paletteStatNum}>{stats.answered}</Text>
              <Text style={styles.paletteStatLabel}>Answered</Text>
            </View>
            <View style={styles.paletteStatBox}>
              <View style={[styles.statDot, { backgroundColor: RED_ERROR }]} />
              <Text style={styles.paletteStatNum}>{stats.not_answered}</Text>
              <Text style={styles.paletteStatLabel}>Not Answered</Text>
            </View>
            <View style={styles.paletteStatBox}>
              <View style={[styles.statDot, { backgroundColor: ORANGE_WARNING }]} />
              <Text style={styles.paletteStatNum}>{stats.marked_for_review}</Text>
              <Text style={styles.paletteStatLabel}>For Review</Text>
            </View>
            <View style={styles.paletteStatBox}>
              <View style={[styles.statDot, { backgroundColor: GREY_LIGHT }]} />
              <Text style={styles.paletteStatNum}>{stats.not_visited}</Text>
              <Text style={styles.paletteStatLabel}>Not Visited</Text>
            </View>
          </View>

          <ScrollView style={styles.paletteScroll}>
            {sections.length > 0 ? sections.map((sec) => {
              const secId = sec._id || sec.sectionId;
              const secQs = questions.filter(q => q._sectionId === secId);
              if (secQs.length === 0) return null;
              const subsections = sec.subsections || [];
              
              return (
                <View key={secId} style={{marginBottom: 24}}>
                  <Text style={{...typography.caption, fontWeight: '700', marginBottom: 12, color: colors.textSecondary, textTransform: 'uppercase'}}>{sec.title}</Text>
                  
                  {subsections.length > 0 ? subsections.map((sub: any) => {
                     const subId = sub._id || sub.subsectionId;
                     const subQs = secQs.filter(q => q._subsectionId === subId);
                     if (subQs.length === 0) return null;
                     return (
                        <View key={subId} style={{marginBottom: 16}}>
                           <Text style={{...typography.caption, fontWeight: '700', marginBottom: 12, color: colors.textSecondary, textTransform: 'uppercase'}}>{sub.title}</Text>
                           <View style={styles.qGrid}>
                             {subQs.map((q) => {
                               const i = questions.findIndex(xq => (xq._id || xq.questionId) === (q._id || q.questionId));
                               const qNum = i + 1;
                               const status = qStatus[q._id || q.questionId];
                               let bg = GREY_LIGHT; let txt = colors.textPrimary;
                               if (status === 'answered') { bg = GREEN_SUCCESS; txt = '#fff'; }
                               else if (status === 'not_answered') { bg = RED_ERROR; txt = '#fff'; }
                               else if (status === 'marked_for_review') { bg = ORANGE_WARNING; txt = '#fff'; }
                               if (currentIndex === i) { bg = APP_BLUE; txt = '#fff'; }
                               return (
                                 <TouchableOpacity key={i} style={[styles.qCircle, { backgroundColor: bg }]} onPress={() => { jumpToQuestion(i); setShowPalette(false); }}>
                                   <Text style={[styles.qNumText, { color: txt }]}>{qNum}</Text>
                                 </TouchableOpacity>
                               );
                             })}
                           </View>
                        </View>
                     );
                  }) : (
                     <View style={styles.qGrid}>
                       {secQs.map((q) => {
                         const i = questions.findIndex(xq => (xq._id || xq.questionId) === (q._id || q.questionId));
                         const qNum = i + 1;
                         const status = qStatus[q._id || q.questionId];
                         let bg = GREY_LIGHT; let txt = colors.textPrimary;
                         if (status === 'answered') { bg = GREEN_SUCCESS; txt = '#fff'; }
                         else if (status === 'not_answered') { bg = RED_ERROR; txt = '#fff'; }
                         else if (status === 'marked_for_review') { bg = ORANGE_WARNING; txt = '#fff'; }
                         if (currentIndex === i) { bg = APP_BLUE; txt = '#fff'; }
                         return (
                           <TouchableOpacity key={i} style={[styles.qCircle, { backgroundColor: bg }]} onPress={() => { jumpToQuestion(i); setShowPalette(false); }}>
                             <Text style={[styles.qNumText, { color: txt }]}>{qNum}</Text>
                           </TouchableOpacity>
                         );
                       })}
                     </View>
                  )}
                </View>
              )
            }) : (
              <View style={styles.qGrid}>
                {questions.map((q, i) => {
                  const qNum = i + 1;
                  const status = qStatus[q._id || q.questionId];
                  let bg = GREY_LIGHT; let txt = colors.textPrimary;
                  if (status === 'answered') { bg = GREEN_SUCCESS; txt = '#fff'; }
                  else if (status === 'not_answered') { bg = RED_ERROR; txt = '#fff'; }
                  else if (status === 'marked_for_review') { bg = ORANGE_WARNING; txt = '#fff'; }
                  if (currentIndex === i) { bg = APP_BLUE; txt = '#fff'; }
                  return (
                    <TouchableOpacity key={i} style={[styles.qCircle, { backgroundColor: bg }]} onPress={() => { jumpToQuestion(i); setShowPalette(false); }}>
                      <Text style={[styles.qNumText, { color: txt }]}>{qNum}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </ScrollView>

          <View style={styles.paletteFooter}>
            <TouchableOpacity style={[styles.navBtnPrimary, {width: '100%', backgroundColor: APP_BLUE, shadowColor: APP_BLUE}]} onPress={handleShowSubmit}>
              <Text style={styles.navBtnPrimaryText}>Submit Test</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  const renderSubmitModal = () => (
    <Modal visible={showSubmitConfirm} transparent animationType="fade">
      <View style={styles.modalBackdrop}>
        <View style={styles.submitModalContainer}>
          <View style={[styles.submitModalIconBox, { backgroundColor: APP_BLUE }]}>
            <MaterialCommunityIcons name="send-outline" size={32} color="#fff" />
          </View>
          <Text style={styles.submitModalTitle}>Submit Test?</Text>
          <Text style={styles.submitModalSubtitle}>{exam.title} · Competitive Examination</Text>

          <View style={styles.submitStatsGrid}>
            <View style={[styles.submitStatCard, { backgroundColor: '#dcfce7', borderColor: '#10b981' }]}>
              <MaterialCommunityIcons name="check-circle-outline" size={24} color={GREEN_SUCCESS} style={{marginBottom:8}}/>
              <Text style={[styles.submitStatNum, { color: GREEN_SUCCESS }]}>{stats.answered}</Text>
              <Text style={[styles.submitStatLabel, { color: colors.textSecondary }]}>Answered</Text>
            </View>
            <View style={[styles.submitStatCard, { backgroundColor: '#fee2e2', borderColor: '#ef4444' }]}>
              <MaterialCommunityIcons name="close-circle-outline" size={24} color={RED_ERROR} style={{marginBottom:8}}/>
              <Text style={[styles.submitStatNum, { color: RED_ERROR }]}>{stats.not_answered + stats.not_visited}</Text>
              <Text style={[styles.submitStatLabel, { color: colors.textSecondary }]}>Unanswered</Text>
            </View>
          </View>

          <TouchableOpacity style={[styles.navBtnPrimary, { width: '100%', marginBottom: 12, backgroundColor: APP_BLUE, shadowColor: APP_BLUE }]} onPress={submitTest}>
             <Text style={styles.navBtnPrimaryText}>Submit Final Test</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.navBtnOutline, { width: '100%' }]} onPress={() => setShowSubmitConfirm(false)}>
             <Text style={styles.navBtnOutlineText}>Continue Test</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  const renderWarningModal = () => (
    <Modal visible={showWarningModal} transparent animationType="fade">
      <View style={styles.modalBackdrop}>
        <View style={styles.submitModalContainer}>
          <View style={[styles.submitModalIconBox, { backgroundColor: colors.error, borderColor: '#fff' }]}>
            <MaterialCommunityIcons name="shield-alert" size={32} color="#fff" />
          </View>
          <Text style={[styles.submitModalTitle, { color: colors.error }]}>Integrity Violation</Text>
          <Text style={[styles.submitModalSubtitle, {marginBottom: 16, color: colors.textPrimary, fontWeight: '700'}]}>
            You have left the examination screen.
          </Text>
          <Text style={[styles.submitModalSubtitle, {marginBottom: 32, color: colors.error }]}>
            Total violations recorded: {integrityEvents.length}. Continual switching may lead to automatic submission and cancellation of your exam attempt.
          </Text>
          <Button title="Acknowledge & Resume" onPress={() => setShowWarningModal(false)} style={{ backgroundColor: colors.error, borderWidth: 0 }} textStyle={{color:'#fff'}} />
        </View>
      </View>
    </Modal>
  );

  const renderExitConfirmModal = () => (
    <Modal visible={showExitConfirm} transparent animationType="fade">
      <View style={styles.modalBackdrop}>
        <View style={styles.submitModalContainer}>
          <View style={[styles.submitModalIconBox, { backgroundColor: colors.error, borderColor: '#fff' }]}>
            <MaterialCommunityIcons name="exit-to-app" size={32} color="#fff" />
          </View>
          <Text style={styles.submitModalTitle}>Exit Examination?</Text>
          <Text style={[styles.submitModalSubtitle, {marginBottom: 32}]}>Leaving now will submit your current attempt. Unsaved progress will be automatically saved.</Text>
          <Button title="Continue Exam" variant="outline" onPress={() => setShowExitConfirm(false)} style={{marginBottom:12}} />
          <Button title="Submit & Exit" onPress={submitTest} style={{ backgroundColor: '#10b981', borderWidth: 0 }} textStyle={{color:'#fff'}} />
        </View>
      </View>
    </Modal>
  );

  // Removed renderSectionTransitionModal



  const currentOptions = currentQ.options ? Object.keys(currentQ.options).map(k => ({ id: k, text: currentQ.options[k] })) : [];
  const currentQId = currentQ._id || currentQ.questionId;
  const currentSelected = answers[currentQId];
  const isMarkedForReview = qStatus[currentQId] === 'marked_for_review';
  
  const activeSection = sections.find(s => (s._id || s.sectionId) === activeSectionId);
  const activeSubsections = activeSection?.subsections || [];

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'padding'} keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 32}>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      {renderPaletteModal()}
      {renderSubmitModal()}
      {renderExitConfirmModal()}
      {renderWarningModal()}

      {/* Clean White Header */}
      <View style={styles.header}>
        <View style={{ marginBottom: 12, paddingHorizontal: 8 }}>
          <Text style={[styles.headerSubtitleText, { fontSize: 16, fontWeight: '700', color: colors.textPrimary }]} numberOfLines={2}>
            {exam.title || 'Mock Examination'}
          </Text>
        </View>
        <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4}}>
            <View style={[styles.timerBadge, { marginRight: 0, paddingHorizontal: 12, paddingVertical: 10 }]}>
              <MaterialCommunityIcons name="clock-outline" size={16} color={timeLeft < 300 ? RED_ERROR : colors.textPrimary} style={{marginRight: 6}} />
              <Text style={[styles.timerText, { color: timeLeft < 300 ? RED_ERROR : colors.textPrimary }]}>
                {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
              </Text>
            </View>
            <View style={[styles.integrityBtn, { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8f9fc', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8 }]}>
              <MaterialCommunityIcons 
                name={integrityEvents.length > 0 ? "shield-alert" : "shield-check"} 
                size={18} 
                color={integrityEvents.length > 0 ? RED_ERROR : colors.textSecondary} 
              />
              <Text style={[styles.integrityBtnText, { marginLeft: 6, color: integrityEvents.length > 0 ? RED_ERROR : colors.textSecondary, fontWeight: '700', fontSize: 13 }]}>
                {integrityEvents.length}
              </Text>
            </View>
            <TouchableOpacity style={[styles.submitHeaderBtn, { marginRight: 0, paddingHorizontal: 16, paddingVertical: 10 }]} onPress={handleShowSubmit}>
              <Text style={styles.submitHeaderBtnText}>Submit</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.paletteBtn, { width: undefined, paddingHorizontal: 16, paddingVertical: 10 }]} onPress={() => setShowPalette(true)}>
              <MaterialCommunityIcons name="menu" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
        </View>
      </View>

      <ScrollView 
        style={styles.content} 
        contentContainerStyle={{padding: 20, paddingBottom: 20}}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.sectionHeaderContainer}>
          <View style={{flex: 1}}>
            <Text style={styles.sectionHeadingText}>{activeSection?.title || 'Section'}</Text>
            <Text style={styles.sectionDescriptionText}>All questions are necessary!</Text>
          </View>
          <View style={{flexDirection: 'row', alignItems: 'center'}}>
            <View style={styles.marksBadgePositive}>
                <Text style={styles.marksPositiveText}>+{currentQ.marks || 2}</Text>
            </View>
            <View style={styles.marksBadgeNegative}>
                <Text style={styles.marksNegativeText}>-{currentQ.negativeMarks || 0}</Text>
            </View>
          </View>
        </View>

        <View style={styles.qMetaRow}>
          <Text style={styles.qNumTextDisplay}>Question {currentIndex + 1}</Text>
          <View style={{flex:1}}/>
          <View style={[styles.metaBadge, 
              currentQ.questionType === 'MULTIPLE_CORRECT' ? {backgroundColor: APP_PURPLE_LIGHT} :
              currentQ.questionType === 'DESCRIPTIVE' ? {backgroundColor: APP_BLUE_LIGHT} :
              {backgroundColor: YELLOW_LIGHT}
          ]}>
              <Text style={[styles.metaBadgeText, 
                  currentQ.questionType === 'MULTIPLE_CORRECT' ? {color: APP_PURPLE} :
                  currentQ.questionType === 'DESCRIPTIVE' ? {color: APP_BLUE} :
                  {color: YELLOW_WARNING}
              ]}>{currentQ.questionType === 'MULTIPLE_CORRECT' ? 'MULTIPLE CHOICE' : currentQ.questionType === 'DESCRIPTIVE' ? 'DESCRIPTIVE' : 'SINGLE CHOICE'}</Text>
          </View>
        </View>

        <View style={styles.qCard}>
          <View style={{flexDirection:'row'}}>
            <View style={{flex: 1}}><QuestionRenderer content={currentQ.questionText} /></View>
          </View>
        </View>

        {currentOptions.map((opt) => {
          const isMultiple = currentQ.questionType === 'MULTIPLE_CORRECT';
          const isSelected = isMultiple
            ? (currentSelected ? currentSelected.split(',').includes(opt.id) : false)
            : currentSelected === opt.id;
            
          const activeColor = isMultiple ? APP_PURPLE : APP_BLUE;
          const activeBg = isMultiple ? APP_PURPLE_LIGHT : APP_BLUE_LIGHT;
            
          return (
          <TouchableOpacity 
            key={opt.id} 
            style={[styles.optCard, isSelected && { borderColor: activeColor, backgroundColor: activeBg }]}
            onPress={() => handleSelectOption(opt.id)}
          >
            {isMultiple ? (
               <View style={[styles.checkboxContainer, isSelected && { backgroundColor: activeColor, borderColor: activeColor }]}>
                 {isSelected && <MaterialCommunityIcons name="check" size={16} color="#fff" />}
               </View>
            ) : (
               <View style={[styles.radioContainer, isSelected && { borderColor: activeColor }]}>
                 {isSelected && <View style={[styles.radioDot, { backgroundColor: activeColor }]} />}
               </View>
            )}
            <Text style={[styles.optLetterText, isSelected && { color: activeColor }]}>{opt.id}</Text>
            <View style={{ flex: 1, marginRight: 8 }}>
              <QuestionRenderer content={opt.text} />
            </View>
          </TouchableOpacity>
        )})}
        
        {/* Placeholder for Descriptive / Attachment Logic which is Phase 5 */}
        {currentQ.questionType === 'DESCRIPTIVE' && (
            <DescriptiveAnswerInput
              key={currentQId}
              questionId={currentQId}
              attemptId={attemptId as string}
              initialText={descriptiveAnswers[currentQId] || ''}
              initialAttachments={answerAttachments[currentQId] || []}
              supportsImage={currentQ.supportsImage !== false}
              onChangeStatus={(status) => {
                if (qStatus[currentQId] !== status && qStatus[currentQId] !== 'marked_for_review') {
                  setQStatus(prev => ({...prev, [currentQId]: status}));
                }
              }}
              forceSaveCounter={forceSaveCounter}
              onSave={(text, attachments, hasContent) => {
                const newStatus = hasContent ? 'answered' : 'not_answered';
                updateAnswerStatus(currentQId, null, newStatus, text, attachments);
              }}
            />
        )}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.footerTopRow}>
          <TouchableOpacity style={styles.footerActionBtn} onPress={handleMarkReview}>
            <MaterialCommunityIcons name={isMarkedForReview ? "bookmark" : "bookmark-outline"} size={18} color={ORANGE_WARNING} />
            <Text style={[styles.footerActionText, {color: ORANGE_WARNING}]}>Mark for Review</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.footerActionBtn} onPress={handleClearResponse}>
            <MaterialCommunityIcons name="close-circle-outline" size={18} color={colors.textSecondary} />
            <Text style={styles.footerActionText}>Clear Response</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.footerBottomRow}>
          <TouchableOpacity style={[styles.navBtnOutline, currentIndex === 0 && {opacity: 0.5}]} onPress={goToPrev} disabled={currentIndex === 0}>
            <MaterialCommunityIcons name="arrow-left" size={20} color={colors.textPrimary} />
            <Text style={styles.navBtnOutlineText}>Previous</Text>
          </TouchableOpacity>
          
          {currentIndex === questions.length - 1 ? (
            <TouchableOpacity style={[styles.navBtnPrimary, {backgroundColor: GREEN_SUCCESS, shadowColor: GREEN_SUCCESS}]} onPress={handleShowSubmit}>
              <Text style={styles.navBtnPrimaryText}>Submit</Text>
              <MaterialCommunityIcons name="send-outline" size={20} color="#fff" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={[styles.navBtnPrimary, {backgroundColor: APP_BLUE, shadowColor: APP_BLUE}]} onPress={goToNext}>
              <Text style={styles.navBtnPrimaryText}>Next</Text>
              <MaterialCommunityIcons name="arrow-right" size={20} color="#fff" />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fc' },
  header: { backgroundColor: '#fff', paddingTop: 20, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.border, paddingHorizontal: 12 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20 },
  headerSubtitleText: { ...typography.subtitle, color: '#1e1b4b', fontWeight: '800' },
  timerBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8f9fc', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, marginRight: 12 },
  timerText: { ...typography.caption, fontWeight: '700' },
  paletteBtn: { width: 40, height: 40, borderRadius: 8, backgroundColor: '#e2e8f0', justifyContent: 'center', alignItems: 'center' },
  submitHeaderBtn: { backgroundColor: APP_BLUE, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, marginRight: 12 },
  submitHeaderBtnText: { ...typography.caption, color: '#fff', fontWeight: '700' },
  
  content: { flex: 1, backgroundColor: '#f8f9fc' },
  sectionHeaderContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 20, borderRadius: 24, marginBottom: 20, borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)', ...shadows.small, shadowOpacity: 0.05, elevation: 2 },
  sectionHeadingText: { ...typography.body, color: '#1e1b4b', fontWeight: '800', marginBottom: 4 },
  sectionDescriptionText: { ...typography.caption, color: colors.textSecondary },
  marksBadgePositive: { backgroundColor: 'rgba(16, 185, 129, 0.15)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, marginRight: 8 },
  marksPositiveText: { ...typography.caption, color: GREEN_SUCCESS, fontWeight: '700' },
  marksBadgeNegative: { backgroundColor: 'rgba(239, 68, 68, 0.15)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  marksNegativeText: { ...typography.caption, color: RED_ERROR, fontWeight: '700' },
  
  qMetaRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap' },
  qNumTextDisplay: { ...typography.subtitle, color: '#1e1b4b', fontWeight: '800' },
  metaBadge: { backgroundColor: '#fff7ed', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 4 },
  metaBadgeText: { ...typography.caption, color: ORANGE_WARNING, fontSize: 10, fontWeight: '700' },
  
  qCard: { marginBottom: 20 },
  qText: { flex: 1, ...typography.body, color: colors.textPrimary, lineHeight: 24 },
  
  optCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', paddingVertical: 0, paddingHorizontal: 16, borderRadius: 24, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  checkboxContainer: { width: 20, height: 20, borderRadius: 4, borderWidth: 1, borderColor: colors.textSecondary, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  radioContainer: { width: 20, height: 20, borderRadius: 10, borderWidth: 1, borderColor: colors.textSecondary, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  optLetterText: { ...typography.body, color: colors.textSecondary, fontWeight: '700', fontSize: 14, marginRight: 12 },
  
  footer: { backgroundColor: '#f8f9fc', borderTopWidth: 1, borderTopColor: colors.border, paddingHorizontal: 20, paddingVertical: 16 },
  footerTopRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  footerActionBtn: { flexDirection: 'row', alignItems: 'center' },
  footerActionText: { ...typography.caption, color: colors.textSecondary, marginLeft: 8, fontWeight: '600' },
  footerBottomRow: { flexDirection: 'row', justifyContent: 'space-between' },
  navBtnOutline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 30, paddingVertical: 14, paddingHorizontal: 20, width: '48%', ...shadows.small, shadowOpacity: 0.05, elevation: 1 },
  navBtnOutlineText: { ...typography.body, color: '#1e1b4b', fontWeight: '700', marginLeft: 8 },
  navBtnPrimary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: APP_BLUE, borderRadius: 30, paddingVertical: 14, paddingHorizontal: 20, width: '48%', ...shadows.medium, shadowColor: APP_BLUE },
  navBtnPrimaryText: { ...typography.body, color: '#fff', fontWeight: '700', marginRight: 8 },
  
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  paletteContainer: { backgroundColor: '#f8f9fc', borderTopLeftRadius: 32, borderTopRightRadius: 32, height: height * 0.8 },
  paletteHeader: { backgroundColor: '#fff', padding: 24, borderTopLeftRadius: 32, borderTopRightRadius: 32, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)' },
  paletteTitle: { ...typography.subtitle, color: '#1e1b4b', fontWeight: '800' },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#f8f9fc', justifyContent: 'center', alignItems: 'center' },
  
  paletteStatsGrid: { backgroundColor: '#fff', flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 24, paddingVertical: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)' },
  paletteStatBox: { width: '50%', flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  statDot: { width: 12, height: 12, borderRadius: 6, marginRight: 12 },
  paletteStatNum: { ...typography.body, fontWeight: '800', marginRight: 6, color: '#1e1b4b' },
  paletteStatLabel: { ...typography.caption, color: colors.textPrimary },
  
  paletteScroll: { flex: 1, paddingHorizontal: 24, paddingVertical: 24, backgroundColor: '#f8f9fc' },
  qGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  qCircle: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', margin: 6 },
  qNumText: { ...typography.body, fontWeight: '700' },
  
  paletteFooter: { padding: 24, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: colors.border },
  
  submitModalContainer: { backgroundColor: '#fff', padding: 24, borderTopLeftRadius: 32, borderTopRightRadius: 32 },
  submitModalIconBox: { width: 64, height: 64, borderRadius: 32, backgroundColor: APP_BLUE, justifyContent: 'center', alignItems: 'center', alignSelf: 'center', marginTop: -56, marginBottom: 16, borderWidth: 4, borderColor: '#fff' },
  submitModalTitle: { ...typography.h3, color: '#1e1b4b', textAlign: 'center', marginBottom: 4 },
  submitModalSubtitle: { ...typography.caption, color: colors.textSecondary, textAlign: 'center', marginBottom: 24 },
  submitStatsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 24 },
  submitStatCard: { width: '48%', alignItems: 'center', paddingVertical: 16, marginBottom: 12, backgroundColor: '#ffffff', borderWidth: 1, borderColor: colors.border, borderRadius: borderRadii.m },
  submitStatNum: { ...typography.subtitle, fontWeight: '700', color: '#1e1b4b' },
  submitStatLabel: { ...typography.caption, color: colors.textSecondary, fontSize: 10, marginTop: 4 },
  
  descriptivePlaceholder: { padding: 16, borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed', borderRadius: borderRadii.m, alignItems: 'center', justifyContent: 'center', height: 100 },
  descriptiveText: { ...typography.caption, color: colors.textSecondary }
});
