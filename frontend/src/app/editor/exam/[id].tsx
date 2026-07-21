import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, TextInput, Platform, Modal, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import DraggableFlatList, { ScaleDecorator, RenderItemParams } from 'react-native-draggable-flatlist';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { colors, typography, borderRadii, shadows } from '../../../theme';
import { SectionNode } from '../../../components/editor/SectionNode';
import { useExamEditor } from '../../../context/ExamEditorContext';
import { Picker } from '@react-native-picker/picker';
import { CustomCalendar } from '../../../components/editor/CustomCalendar';
import { CustomTimePicker } from '../../../components/editor/CustomTimePicker';
import DateTimePicker from '@react-native-community/datetimepicker';

export default function UniversalExamEditorScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { draft, loading, saving, setDraftId, updateExamData, publishExam } = useExamEditor();

  // Drawer & Scroll State
  const scrollViewRef = useRef<ScrollView>(null);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [sectionOffsets, setSectionOffsets] = useState<{ [key: string]: number }>({});

  const handleSectionLayout = (id: string, y: number) => {
    setSectionOffsets(prev => ({ ...prev, [id]: y }));
  };

  const scrollToSection = (id: string) => {
    setDrawerVisible(false);
    if (scrollViewRef.current && sectionOffsets[id] !== undefined) {
      scrollViewRef.current.scrollTo({ y: sectionOffsets[id], animated: true });
    }
  };

  const [editingTitle, setEditingTitle] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [editingDuration, setEditingDuration] = useState(false);
  const [newDuration, setNewDuration] = useState('');
  const [editingSectionIndex, setEditingSectionIndex] = useState<number | null>(null);

  // Dynamic Numbering (Resets per main section)
  const globalNumberMap = React.useMemo(() => {
    const map: {[key: string]: number} = {};
    (draft?.examData?.sections || []).forEach((sec: any) => {
      let count = 1;
      if (sec.subsections && sec.subsections.length > 0) {
        sec.subsections.forEach((sub: any) => {
          if (sub.questions) {
            sub.questions.forEach((q: any) => {
              if (q.questionId) map[q.questionId] = count++;
            });
          }
        });
      }
      if (sec.questions && sec.questions.length > 0) {
        sec.questions.forEach((q: any) => {
          if (q.questionId) map[q.questionId] = count++;
        });
      }
    });
    return map;
  }, [draft?.examData?.sections]);
  const [newSectionTitle, setNewSectionTitle] = useState('');

  const [publishModal, setPublishModal] = useState(false);
  const [errorModal, setErrorModal] = useState<{title: string, message: string} | null>(null);
  
  const [scheduledAt, setScheduledAt] = useState<Date | null>(null);
  const [showPicker, setShowPicker] = useState<'date' | 'time' | null>(null);
  const [lateEntryAllowed, setLateEntryAllowed] = useState(false);
  const [lateEntryMinutes, setLateEntryMinutes] = useState('5');

  const durationMinutes = draft?.examData?.exam?.durationMinutes || 180;
  const computedEndTime = React.useMemo(() => {
    if (!scheduledAt) return null;
    return new Date(scheduledAt.getTime() + durationMinutes * 60000);
  }, [scheduledAt, durationMinutes]);

  const [sectionOrder, setSectionOrder] = useState<'fixed' | 'random'>('fixed');
  const [questionOrder, setQuestionOrder] = useState<'fixed' | 'random'>('fixed');
  
  const [deleteQModal, setDeleteQModal] = useState<{ visible: boolean, path: number[] | null, qIdx: number | null }>({ visible: false, path: null, qIdx: null });
  const [deleteSecModal, setDeleteSecModal] = useState<{ visible: boolean, path: number[] | null }>({ visible: false, path: null });
  const [bulkDeleteModalVisible, setBulkDeleteModalVisible] = useState(false);

  const [selectedQuestions, setSelectedQuestions] = useState<string[]>([]);
  const [bulkMoveModalVisible, setBulkMoveModalVisible] = useState(false);
  
  const [isReorderMode, setIsReorderMode] = useState(false);
  const [flatData, setFlatData] = useState<any[]>([]);

  useEffect(() => {
    if (id && typeof id === 'string') {
      setDraftId(id);
    }
  }, [id, setDraftId]);

  useEffect(() => {
    if (draft?.examData?.exam?.title) {
      setNewTitle(draft.examData.exam.title);
    }
    if (draft?.examData?.exam?.durationMinutes) {
      setNewDuration(draft.examData.exam.durationMinutes.toString());
    }
    if (draft?.examData?.exam?.randomization) {
      setSectionOrder(draft.examData.exam.randomization.sectionOrder || 'fixed');
      setQuestionOrder(draft.examData.exam.randomization.questionOrder || 'fixed');
    }
  }, [draft]);

  if (loading || !draft) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

  const examData = draft.examData || {};
  const sections = examData.sections || [];

  const handleUpdateField = async (field: string, value: string) => {
    if (field === 'title') {
      const updated = {
        ...examData,
        exam: { ...examData.exam, title: value }
      };
      await updateExamData(updated);
      setEditingTitle(false);
    } else if (field === 'duration') {
      const updated = {
        ...examData,
        exam: { ...examData.exam, durationMinutes: parseInt(value, 10) || 0 }
      };
      await updateExamData(updated);
      setEditingDuration(false);
    }
  };

  const handleDeleteSection = (path: number[]) => {
    setDeleteSecModal({ visible: true, path });
  };

  const confirmDeleteSection = async () => {
    if (!deleteSecModal.path) return;
    const path = deleteSecModal.path;
    const updatedSecs = JSON.parse(JSON.stringify(sections));
    let deletedQuestionsCount = 0;
    
    if (path.length === 1) {
      const sec = updatedSecs[path[0]];
      if (sec.questions) deletedQuestionsCount += sec.questions.length;
      if (sec.subsections) {
        sec.subsections.forEach((sub: any) => {
          if (sub.questions) deletedQuestionsCount += sub.questions.length;
        });
      }
      updatedSecs.splice(path[0], 1);
    } else if (path.length === 2) {
      const sec = updatedSecs[path[0]];
      const sub = sec.subsections[path[1]];
      if (sub.questions) deletedQuestionsCount += sub.questions.length;
      sec.subsections.splice(path[1], 1);
    }
    
    const totalQ = Math.max(0, (examData.exam?.totalQuestions || 0) - deletedQuestionsCount);
    await updateExamData({ ...examData, sections: updatedSecs, exam: { ...examData.exam, totalQuestions: totalQ } });
    setDeleteSecModal({ visible: false, path: null });
  };

  const handleUpdateSectionField = async (path: number[], field: string, value: any) => {
    const updatedSecs = JSON.parse(JSON.stringify(sections));
    if (path.length === 1) {
      updatedSecs[path[0]][field] = value;
    } else if (path.length === 2) {
      updatedSecs[path[0]].subsections[path[1]][field] = value;
    }
    await updateExamData({ ...examData, sections: updatedSecs });
  };

  const handleAddSection = async () => {
    const sIdx = sections.length + 1;
    const newSection = {
      sectionId: `sec-${sIdx}`,
      title: `Section ${sIdx}`,
      questionType: "mcq",
      subsections: [],
      questions: []
    };
    const updated = {
      ...examData,
      sections: [...sections, newSection]
    };
    await updateExamData(updated);
  };

  const handleAddSubsection = async (path: number[]) => {
    const sIdx = path[0];
    const updatedSecs = JSON.parse(JSON.stringify(sections));
    if (!updatedSecs[sIdx].subsections) updatedSecs[sIdx].subsections = [];
    const subIdx = updatedSecs[sIdx].subsections.length + 1;
    updatedSecs[sIdx].subsections.push({
      sectionId: `sec-${sIdx + 1}-sub-${subIdx}`,
      title: `Subsection ${subIdx}`,
      questionType: "mcq",
      questions: []
    });
    await updateExamData({ ...examData, sections: updatedSecs });
  };

  const handleAddQuestion = async (path: number[]) => {
    const totalQ = examData.exam?.totalQuestions || 0;
    const newQ = {
      questionId: `q-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      questionText: "",
      questionType: "SINGLE_CORRECT",
      options: {},
      correctAnswer: "",
      marks: 0
    };
    const updatedSecs = JSON.parse(JSON.stringify(sections));
    
    if (path.length === 1) {
      if (!updatedSecs[path[0]].questions) updatedSecs[path[0]].questions = [];
      updatedSecs[path[0]].questions.push(newQ);
    } else if (path.length === 2) {
      if (!updatedSecs[path[0]].subsections) updatedSecs[path[0]].subsections = [];
      if (!updatedSecs[path[0]].subsections[path[1]].questions) updatedSecs[path[0]].subsections[path[1]].questions = [];
      updatedSecs[path[0]].subsections[path[1]].questions.push(newQ);
    }
    await updateExamData({ ...examData, sections: updatedSecs, exam: { ...examData.exam, totalQuestions: totalQ + 1 } });
  };


  const handlePublish = async () => {
    if (sections.length === 0) {
      Alert.alert('Validation Error', 'Exam must have at least one section.');
      return;
    }
    
    // Detailed validation
    for (let sIdx = 0; sIdx < sections.length; sIdx++) {
      const sec = sections[sIdx];
      const hasQuestions = sec.questions?.length > 0;
      const hasSubsections = sec.subsections?.length > 0;
      
      if (!hasQuestions && !hasSubsections) {
        Alert.alert('Validation Error', `Section "${sec.title || sIdx+1}" is empty. Please add questions or subsections.`);
        return;
      }
      
          const validateQuestions = (qs: any[], containerName: string) => {
        if (!qs) return true;
        for (let qIdx = 0; qIdx < qs.length; qIdx++) {
          const q = qs[qIdx];
          const displayNum = globalNumberMap[q.questionId] || '?';
          if (!q.questionText || !q.questionText.trim()) {
            Alert.alert('Validation Error', `Question Q${displayNum} in "${containerName}" is empty. Please enter the question text.`);
            return false;
          }
          if (q.questionType === 'SINGLE_CORRECT' || q.questionType === 'MULTIPLE_CORRECT') {
            const optionsKeys = q.options ? Object.keys(q.options).filter(k => q.options[k].trim() !== '') : [];
            if (optionsKeys.length < 2) {
              Alert.alert('Validation Error', `Question Q${displayNum} in "${containerName}" must have at least 2 options.`);
              return false;
            }
            if (!q.correctAnswer) {
              Alert.alert('Validation Error', `Question Q${displayNum} in "${containerName}" is missing a correct answer selection.`);
              return false;
            }
          }
        }
        return true;
      };

      if (!validateQuestions(sec.questions || [], sec.title || `Section ${sIdx+1}`)) return;
      
      if (hasSubsections) {
        for (let subIdx = 0; subIdx < sec.subsections.length; subIdx++) {
          const sub = sec.subsections[subIdx];
          if (!sub.questions || sub.questions.length === 0) {
            Alert.alert('Validation Error', `Subsection "${sub.title || subIdx+1}" inside "${sec.title}" is empty.`);
            return;
          }
          if (!validateQuestions(sub.questions, sub.title || `Subsection ${subIdx+1}`)) return;
        }
      }
    }

    setPublishModal(true);
  };

  const confirmPublish = async () => {
    if (scheduledAt && scheduledAt.getTime() < new Date().getTime()) {
      setErrorModal({ title: 'Time Validation Failed', message: 'The scheduled start time has already passed. Please select a future time.' });
      return;
    }
    try {
      const updated = {
        ...examData,
        exam: { 
          ...examData.exam, 
          randomization: { sectionOrder, questionOrder }
        }
      };
      if (scheduledAt) {
        updated.exam.scheduledAt = scheduledAt.toISOString();
      }
      if (lateEntryAllowed && scheduledAt) {
        updated.exam.lateEntryAllowed = true;
        const mins = parseInt(lateEntryMinutes, 10) || 0;
        updated.exam.lateEntryBufferMinutes = mins;
      } else {
        updated.exam.lateEntryAllowed = false;
        updated.exam.lateEntryBufferMinutes = 0;
      }
      await updateExamData(updated);

      setPublishModal(false);
      await publishExam(updated);
      router.replace('/learning/personal?tab=My Exams' as any);
    } catch (e: any) {
      setErrorModal({ title: 'Error', message: e.response?.data?.message || 'Failed to publish exam' });
    }
  };

  const handleDeleteQuestion = (path: number[], qIdx: number) => {
    setDeleteQModal({ visible: true, path, qIdx });
  };

  const confirmDeleteQuestion = async () => {
    if (!deleteQModal.path || deleteQModal.qIdx === null) return;
    const { path, qIdx } = deleteQModal;
    const updatedSecs = JSON.parse(JSON.stringify(sections));
    
    if (path.length === 1) {
      updatedSecs[path[0]].questions = updatedSecs[path[0]].questions.filter((_: any, idx: number) => idx !== qIdx);
    } else if (path.length === 2) {
      updatedSecs[path[0]].subsections[path[1]].questions = updatedSecs[path[0]].subsections[path[1]].questions.filter((_: any, idx: number) => idx !== qIdx);
    }

    const totalQ = Math.max(0, (examData.exam?.totalQuestions || 1) - 1);
    await updateExamData({ ...examData, sections: updatedSecs, exam: { ...examData.exam, totalQuestions: totalQ } });
    setDeleteQModal({ visible: false, path: null, qIdx: null });
  };

  const handleBulkDelete = () => {
    setBulkDeleteModalVisible(true);
  };

  const confirmBulkDelete = async () => {
    const updatedSecs = JSON.parse(JSON.stringify(sections));
    let totalRemoved = 0;
    
    const filterQuestions = (qs: any[]) => {
      if (!qs) return [];
      const initialLen = qs.length;
      const filtered = qs.filter((q: any) => !selectedQuestions.includes(q.questionId));
      totalRemoved += (initialLen - filtered.length);
      return filtered;
    };

    updatedSecs.forEach((sec: any) => {
      sec.questions = filterQuestions(sec.questions);
      if (sec.subsections) {
        sec.subsections.forEach((sub: any) => {
          sub.questions = filterQuestions(sub.questions);
        });
      }
    });

    const totalQ = Math.max(0, (examData.exam?.totalQuestions || 0) - totalRemoved);
    await updateExamData({ ...examData, sections: updatedSecs, exam: { ...examData.exam, totalQuestions: totalQ } });
    setSelectedQuestions([]);
    setBulkDeleteModalVisible(false);
  };

  const handleBulkDuplicate = async () => {
    const updatedSecs = JSON.parse(JSON.stringify(sections));
    let currentTotal = examData.exam?.totalQuestions || 0;
    
    const processQuestions = (qs: any[]) => {
      if (!qs) return qs;
      const newQs: any[] = [];
      qs.forEach((q: any) => {
        newQs.push(q);
        if (selectedQuestions.includes(q.questionId)) {
          currentTotal++;
          const duplicate = JSON.parse(JSON.stringify(q));
          duplicate.questionId = `q-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
          delete duplicate.questionNumber;
          duplicate.questionText = duplicate.questionText + " (Copy)";
          newQs.push(duplicate);
        }
      });
      return newQs;
    };

    updatedSecs.forEach((sec: any) => {
      sec.questions = processQuestions(sec.questions);
      if (sec.subsections) {
        sec.subsections.forEach((sub: any) => {
          sub.questions = processQuestions(sub.questions);
        });
      }
    });

    await updateExamData({ ...examData, sections: updatedSecs, exam: { ...examData.exam, totalQuestions: currentTotal } });
    setSelectedQuestions([]);
  };

  const handleBulkMove = () => {
    setBulkMoveModalVisible(true);
  };

  const confirmBulkMove = async (destPath: number[]) => {
    const updatedSecs = JSON.parse(JSON.stringify(sections));
    const extractedQuestions: any[] = [];
    
    const extractQuestions = (qs: any[]) => {
      if (!qs) return [];
      const remaining: any[] = [];
      qs.forEach((q: any) => {
        if (selectedQuestions.includes(q.questionId)) {
          extractedQuestions.push(q);
        } else {
          remaining.push(q);
        }
      });
      return remaining;
    };

    updatedSecs.forEach((sec: any) => {
      sec.questions = extractQuestions(sec.questions);
      if (sec.subsections) {
        sec.subsections.forEach((sub: any) => {
          sub.questions = extractQuestions(sub.questions);
        });
      }
    });

    if (destPath.length === 1) {
      if (!updatedSecs[destPath[0]].questions) updatedSecs[destPath[0]].questions = [];
      updatedSecs[destPath[0]].questions.push(...extractedQuestions);
    } else if (destPath.length === 2) {
      if (!updatedSecs[destPath[0]].subsections) updatedSecs[destPath[0]].subsections = [];
      if (!updatedSecs[destPath[0]].subsections[destPath[1]].questions) updatedSecs[destPath[0]].subsections[destPath[1]].questions = [];
      updatedSecs[destPath[0]].subsections[destPath[1]].questions.push(...extractedQuestions);
    }

    await updateExamData({ ...examData, sections: updatedSecs });
    setBulkMoveModalVisible(false);
    setSelectedQuestions([]);
  };

  const renderQuestion = (q: any, path: number[], qIdx: number) => {
    const secRouteId = path.join('_');
    const isSelected = selectedQuestions.includes(q.questionId);
    const selectionMode = selectedQuestions.length > 0;

    const toggleSelection = (qid: string) => {
      setSelectedQuestions(prev => prev.includes(qid) ? prev.filter(id => id !== qid) : [...prev, qid]);
    };

    const handlePress = () => {
      if (selectionMode) {
        toggleSelection(q.questionId);
      } else {
        router.push(`/editor/exam/${id}/section/${secRouteId}/question/${qIdx}` as any);
      }
    };

    const handleLongPress = () => {
      if (!selectionMode) toggleSelection(q.questionId);
    };

    return (
      <TouchableOpacity 
        key={q.questionId || qIdx} 
        style={[styles.qRowCompact, isSelected && styles.qRowCompactSelected]}
        onPress={handlePress}
        onLongPress={handleLongPress}
        delayLongPress={300}
      >
        <View style={{flexDirection: 'row', alignItems: 'center', flex: 1}}>
          {selectionMode && (
            <MaterialCommunityIcons 
              name={isSelected ? "checkbox-marked-circle" : "checkbox-blank-circle-outline"} 
              size={20} 
              color={isSelected ? colors.primary : colors.textTertiary} 
              style={{marginRight: 8}}
            />
          )}
          <Text style={styles.qRowCompactNum}>Q{globalNumberMap[q.questionId] || '?'}</Text>
          <Text style={styles.qRowCompactText} numberOfLines={1}>{q.questionText || 'New Question...'}</Text>
        </View>
        <View style={{flexDirection: 'row', alignItems: 'center', marginLeft: 12}}>
          <View style={[styles.qRowCompactMetaBadge, { backgroundColor: '#e3f2fd' }]}>
            <Text style={[styles.qRowCompactMetaText, { color: colors.primaryDark }]}>+{q.marks !== undefined ? q.marks : 2} / -{q.negativeMarks !== undefined ? q.negativeMarks : 0}</Text>
          </View>
          <View style={styles.qRowCompactMetaBadge}>
            <Text style={styles.qRowCompactMetaText}>{q.questionType?.replace('_', ' ') || 'SINGLE CORRECT'}</Text>
          </View>
          {!selectionMode && (
            <TouchableOpacity onPress={(e) => { e.stopPropagation(); handleDeleteQuestion(path, qIdx); }} style={{marginLeft: 8, padding: 4}}>
              <MaterialCommunityIcons name="trash-can-outline" size={18} color="#d32f2f" />
            </TouchableOpacity>
          )}
          <MaterialCommunityIcons name="chevron-right" size={16} color={colors.textTertiary} style={{marginLeft: 4}} />
        </View>
      </TouchableOpacity>
    );
  };

  const flattenExamData = (secs: any[]) => {
    const flat: any[] = [];
    secs.forEach((sec, sIdx) => {
      flat.push({
        key: sec.sectionId || `s-${sIdx}`,
        type: 'section',
        title: sec.title,
        originalData: sec,
        indent: 0
      });
      if (sec.subsections) {
        sec.subsections.forEach((sub: any, subIdx: number) => {
          flat.push({
            key: sub.sectionId || `s-${sIdx}-sub-${subIdx}`,
            type: 'subsection',
            title: sub.title,
            originalData: sub,
            indent: 1
          });
          if (sub.questions) {
            sub.questions.forEach((q: any, qIdx: number) => {
              flat.push({
                key: q.questionId || `s-${sIdx}-sub-${subIdx}-q-${qIdx}`,
                type: 'question',
                title: q.questionText,
                originalData: q,
                indent: 2
              });
            });
          }
        });
      }
      if (sec.questions && (!sec.subsections || sec.subsections.length === 0)) {
        sec.questions.forEach((q: any, qIdx: number) => {
          flat.push({
            key: q.questionId || `s-${sIdx}-q-${qIdx}`,
            type: 'question',
            title: q.questionText,
            originalData: q,
            indent: 1
          });
        });
      }
    });
    return flat;
  };

  const handleOpenReorder = () => {
    setFlatData(flattenExamData(sections));
    setIsReorderMode(true);
  };

  const handleSaveReorder = async () => {
    const newSections: any[] = [];
    let currentSection: any = null;
    let currentSubsection: any = null;

    flatData.forEach(item => {
      if (item.type === 'section') {
        currentSection = { ...item.originalData, subsections: [], questions: [] };
        newSections.push(currentSection);
        currentSubsection = null;
      } else if (item.type === 'subsection') {
        if (!currentSection) {
           currentSection = { sectionId: `sec-${Date.now()}`, title: 'New Section', questionType: 'SINGLE_CORRECT', subsections: [], questions: [] };
           newSections.push(currentSection);
        }
        currentSubsection = { ...item.originalData, questions: [] };
        currentSection.subsections.push(currentSubsection);
      } else if (item.type === 'question') {
        if (!currentSection) {
           currentSection = { sectionId: `sec-${Date.now()}`, title: 'New Section', questionType: 'SINGLE_CORRECT', subsections: [], questions: [] };
           newSections.push(currentSection);
        }
        if (currentSubsection) {
           currentSubsection.questions.push(item.originalData);
        } else {
           currentSection.questions.push(item.originalData);
        }
      }
    });
    
    await updateExamData({ ...examData, sections: newSections });
    setIsReorderMode(false);
  };

  const renderReorderItem = ({ item, drag, isActive }: RenderItemParams<any>) => {
    const iconMap = {
      'section': 'folder',
      'subsection': 'folder-outline',
      'question': 'file-document-outline'
    };
    const colorMap = {
      'section': colors.primaryDark,
      'subsection': colors.primary,
      'question': colors.textSecondary
    };
    
    return (
      <ScaleDecorator>
        <TouchableOpacity
          onLongPress={drag}
          disabled={isActive}
          style={[
            styles.reorderItem,
            { marginLeft: item.indent * 24, backgroundColor: isActive ? '#f0f4f8' : '#fff' },
            isActive && { ...shadows.medium, elevation: 5 }
          ]}
        >
          <MaterialCommunityIcons name="drag" size={24} color={colors.textTertiary} style={{marginRight: 8}} />
          <MaterialCommunityIcons name={iconMap[item.type as 'section'|'subsection'|'question'] as any} size={20} color={colorMap[item.type as 'section'|'subsection'|'question']} style={{marginRight: 8}} />
          <Text style={[styles.reorderItemText, item.type === 'section' && {fontWeight: '800'}]} numberOfLines={1}>
            {item.title || 'Untitled'}
          </Text>
        </TouchableOpacity>
      </ScaleDecorator>
    );
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={{flexDirection: 'row', alignItems: 'center', flex: 1}}>
          <TouchableOpacity onPress={() => { 
            if (isReorderMode) {
               setIsReorderMode(false); 
            } else {
               if (draft?.institutionId) {
                  router.navigate(`/space/${draft.institutionId}` as any);
               } else {
                  router.navigate('/learning/personal?tab=My Exams' as any);
               }
            }
          }} style={styles.backBtn}>
            <MaterialCommunityIcons name={isReorderMode ? "close" : "arrow-left"} size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>{isReorderMode ? 'Reorder Exam' : 'Exam Editor'}</Text>
        </View>
        
        {isReorderMode ? (
          <TouchableOpacity onPress={handleSaveReorder} style={[styles.publishBtn, { backgroundColor: colors.primary }]}>
            <Text style={[styles.publishBtnText, { color: '#fff' }]}>Save Order</Text>
          </TouchableOpacity>
        ) : (
          <View style={{flexDirection: 'row', alignItems: 'center'}}>
            <TouchableOpacity onPress={handleOpenReorder} style={[styles.publishBtn, {marginRight: 8, backgroundColor: '#f0f4f8'}]}>
               <MaterialCommunityIcons name="swap-vertical" size={20} color={colors.primaryDark} />
            </TouchableOpacity>
            <TouchableOpacity onPress={handlePublish} disabled={saving} style={styles.publishBtn}>
                {saving ? <ActivityIndicator size="small" color={colors.primary} /> : <Text style={styles.publishBtnText}>Publish</Text>}
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Workspace Navigation Bar */}
      {!isReorderMode && (
        <View style={{ backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border, paddingHorizontal: 20, paddingVertical: 12 }}>
          <TouchableOpacity onPress={() => setDrawerVisible(true)} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <MaterialCommunityIcons name="menu" size={20} color={colors.primaryDark} style={{marginRight: 8}} />
            <Text style={{ fontWeight: '700', color: colors.primaryDark }}>Paper Outline</Text>
          </TouchableOpacity>
        </View>
      )}

      {isReorderMode ? (
        <View style={{ flex: 1 }}>
          <View style={{padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border}}>
            <Text style={{color: colors.textSecondary, fontSize: 13}}>
              Hold and drag items to reorganize. The hierarchy automatically adjusts based on order.
            </Text>
          </View>
          <DraggableFlatList
            data={flatData}
            onDragEnd={({ data }) => setFlatData(data)}
            keyExtractor={(item) => item.key}
            renderItem={renderReorderItem}
            contentContainerStyle={{padding: 16, paddingBottom: 100}}
          />
        </View>
      ) : (
        <ScrollView ref={scrollViewRef} style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.examHeaderCompact}>
          <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12}}>
            <View style={{flex: 1, paddingRight: 12}}>
              {editingTitle ? (
                <View style={{flexDirection: 'row', alignItems: 'center', marginBottom: 4}}>
                  <TextInput
                    style={styles.examTitleInputCompact}
                    value={newTitle}
                    onChangeText={setNewTitle}
                    autoFocus
                  />
                  <TouchableOpacity onPress={() => handleUpdateField('title', newTitle)} style={styles.saveIconBtn} disabled={saving}>
                    {saving ? <ActivityIndicator size="small" color="#fff" /> : <MaterialCommunityIcons name="check" size={20} color="#fff" />}
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={{flexDirection: 'row', alignItems: 'flex-start', marginBottom: 4}}>
                  <Text style={styles.examTitleCompact} numberOfLines={2}>{examData.exam?.title}</Text>
                  <TouchableOpacity onPress={() => setEditingTitle(true)} style={styles.editIconBtn}>
                    <MaterialCommunityIcons name="pencil-outline" size={16} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {editingDuration ? (
              <View style={[styles.chip, { paddingVertical: 0 }]}>
                <TextInput
                  style={{ fontSize: 13, minWidth: 30, textAlign: 'center', padding: 0 }}
                  value={newDuration}
                  onChangeText={setNewDuration}
                  keyboardType="numeric"
                  autoFocus
                  onBlur={() => handleUpdateField('duration', newDuration)}
                  onSubmitEditing={() => handleUpdateField('duration', newDuration)}
                />
                <Text style={styles.chipText}>m</Text>
              </View>
            ) : (
              <TouchableOpacity style={styles.chip} onPress={() => setEditingDuration(true)}>
                <MaterialCommunityIcons name="clock-outline" size={14} color={colors.textSecondary} style={{marginRight: 4}}/>
                <Text style={styles.chipText}>{examData.exam?.durationMinutes || 0}m</Text>
                <MaterialCommunityIcons name="pencil-outline" size={12} color={colors.textSecondary} style={{marginLeft: 4}}/>
              </TouchableOpacity>
            )}
            <View style={styles.chip}>
              <MaterialCommunityIcons name="format-list-numbered" size={14} color={colors.textSecondary} style={{marginRight: 4}}/>
              <Text style={styles.chipText}>{examData.exam?.totalQuestions || 0} Qs</Text>
            </View>
            <View style={styles.chip}>
              <MaterialCommunityIcons name="star-outline" size={14} color={colors.textSecondary} style={{marginRight: 4}}/>
              <Text style={styles.chipText}>{examData.exam?.totalMarks || 0} Marks (Auto)</Text>
            </View>
            <View style={[styles.chip, { backgroundColor: '#e8f5e9', borderColor: '#c8e6c9' }]}>
              {saving ? <ActivityIndicator size="small" color="#2e7d32" style={{marginRight: 4}}/> : <MaterialCommunityIcons name="check-circle-outline" size={14} color="#2e7d32" style={{marginRight: 4}}/>}
              <Text style={[styles.chipText, { color: '#2e7d32' }]}>{saving ? 'Saving...' : 'Draft Saved'}</Text>
            </View>
          </ScrollView>
        </View>

        {sections.map((sec: any, sIdx: number) => (
          <View key={sec.sectionId || sIdx} onLayout={(e) => handleSectionLayout(`sec_${sIdx}`, e.nativeEvent.layout.y)}>
            <SectionNode
              section={sec}
              depth={0}
              path={[sIdx]}
              saving={saving}
              onUpdateField={handleUpdateSectionField}
              onAddQuestion={handleAddQuestion}
              onAddSubsection={handleAddSubsection}
              onDeleteSection={handleDeleteSection}
              renderQuestion={renderQuestion}
            />
          </View>
        ))}

        <TouchableOpacity style={styles.addSectionBtn} onPress={handleAddSection}>
          <MaterialCommunityIcons name="plus-box-outline" size={20} color={colors.primary} />
          <Text style={styles.addSectionText}>Add New Section</Text>
        </TouchableOpacity>
        
        <View style={{height: 60}} />
      </ScrollView>
      )}
      
      <Modal visible={publishModal} transparent animationType="fade">
        <View style={styles.modalOverlayCenter}>
          <View style={[styles.modalContentCenter, { width: '95%', maxHeight: '90%', padding: 0, paddingBottom: 0 }]}>
            <ScrollView contentContainerStyle={{ padding: 24 }} showsVerticalScrollIndicator={false} style={{ width: '100%' }}>
              <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Publish Exam</Text>
              <TouchableOpacity onPress={() => setPublishModal(false)}>
                <MaterialCommunityIcons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={{marginBottom: 12, color: colors.textSecondary, fontWeight: '700'}}>
              Exam Schedule (Optional)
            </Text>
            
            <View style={{flexDirection: 'row', gap: 12, marginBottom: 12}}>
              <TouchableOpacity style={[styles.modalInput, {flex: 1}]} onPress={() => setShowPicker('date')}>
                <Text style={{color: scheduledAt ? colors.primaryDark : colors.textTertiary}}>
                  {scheduledAt ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(scheduledAt) : 'Exam Date'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalInput, {flex: 1}]} onPress={() => setShowPicker('time')}>
                <Text style={{color: scheduledAt ? colors.primaryDark : colors.textTertiary}}>
                  {scheduledAt ? new Intl.DateTimeFormat('en-US', {hour: 'numeric', minute:'2-digit', hour12: true}).format(scheduledAt) : 'Start Time'}
                </Text>
              </TouchableOpacity>
            </View>

            {computedEndTime && (
              <View style={[styles.modalInput, { backgroundColor: '#f0f0f0', marginBottom: 16 }]}>
                <Text style={{ color: colors.textSecondary, fontWeight: '700' }}>
                  Ends At (Auto Calculated): {new Intl.DateTimeFormat('en-US', {hour: 'numeric', minute:'2-digit', hour12: true}).format(computedEndTime)}
                </Text>
              </View>
            )}

            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: lateEntryAllowed ? 12 : 16 }}>
               <Switch 
                 value={lateEntryAllowed} 
                 onValueChange={setLateEntryAllowed} 
                 trackColor={{ false: '#e0e0e0', true: '#bbdefb' }} 
                 thumbColor={lateEntryAllowed ? colors.primary : '#f4f3f4'} 
               />
               <Text style={{ marginLeft: 8, color: colors.primaryDark, fontWeight: '600' }}>Allow Late Entry</Text>
            </View>

            {lateEntryAllowed && (
               <View style={{ backgroundColor: '#f8fafc', padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 16 }}>
                 <Text style={{ color: colors.textSecondary, fontWeight: '600', fontSize: 13, marginBottom: 12, lineHeight: 20 }}>
                   Duration after Start Time to allow late entry:
                 </Text>
                 <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <TextInput 
                       value={lateEntryMinutes}
                       onChangeText={setLateEntryMinutes}
                       keyboardType="number-pad"
                       style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, width: 80, textAlign: 'center', fontWeight: '700', color: colors.primaryDark, fontSize: 16 }}
                    />
                    <Text style={{ marginLeft: 12, color: colors.primaryDark, fontWeight: '700', fontSize: 15 }}>minutes</Text>
                 </View>
               </View>
            )}

            <Text style={{marginTop: 20, marginBottom: 12, color: colors.textSecondary, fontWeight: '700'}}>
              Randomization Settings
            </Text>
            
            <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f4f7f9', padding: 12, borderRadius: 12, marginBottom: 12}}>
              <Text style={{color: colors.primaryDark, fontWeight: '600'}}>Section Order</Text>
              <View style={{flexDirection: 'row', backgroundColor: '#e0e6ed', borderRadius: 16, padding: 4}}>
                <TouchableOpacity onPress={() => setSectionOrder('fixed')} style={{paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: sectionOrder === 'fixed' ? '#fff' : 'transparent'}}>
                  <Text style={{fontSize: 12, fontWeight: '700', color: sectionOrder === 'fixed' ? colors.primary : colors.textSecondary}}>Fixed</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setSectionOrder('random')} style={{paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: sectionOrder === 'random' ? '#fff' : 'transparent'}}>
                  <Text style={{fontSize: 12, fontWeight: '700', color: sectionOrder === 'random' ? colors.primary : colors.textSecondary}}>Random</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f4f7f9', padding: 12, borderRadius: 12}}>
              <Text style={{color: colors.primaryDark, fontWeight: '600'}}>Question Order</Text>
              <View style={{flexDirection: 'row', backgroundColor: '#e0e6ed', borderRadius: 16, padding: 4}}>
                <TouchableOpacity onPress={() => setQuestionOrder('fixed')} style={{paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: questionOrder === 'fixed' ? '#fff' : 'transparent'}}>
                  <Text style={{fontSize: 12, fontWeight: '700', color: questionOrder === 'fixed' ? colors.primary : colors.textSecondary}}>Fixed</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setQuestionOrder('random')} style={{paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: questionOrder === 'random' ? '#fff' : 'transparent'}}>
                  <Text style={{fontSize: 12, fontWeight: '700', color: questionOrder === 'random' ? colors.primary : colors.textSecondary}}>Random</Text>
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity onPress={confirmPublish} style={{ backgroundColor: '#4a90e2', paddingVertical: 12, paddingHorizontal: 32, borderRadius: 8, alignItems: 'center', marginTop: 24, alignSelf: 'center' }}>
              {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={{color: '#fff', fontWeight: '700', fontSize: 14}}>Confirm Publish</Text>}
            </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={deleteQModal.visible} transparent animationType="fade">
        <View style={styles.modalOverlayCenter}>
          <View style={styles.modalContentCenter}>
            <View style={styles.modalIconContainer}>
              <MaterialCommunityIcons name="trash-can-outline" size={32} color="#d32f2f" />
            </View>
            <Text style={styles.modalTitleCenter}>Delete Question</Text>
            <Text style={styles.modalMessageCenter}>Are you sure you want to delete this question?</Text>
            
            <View style={styles.modalActionRow}>
              <TouchableOpacity onPress={() => setDeleteQModal({ visible: false, path: null, qIdx: null })} style={[styles.modalActionBtn, {backgroundColor: '#f0f4f8'}]}>
                <Text style={[styles.modalActionBtnText, {color: colors.textSecondary}]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={confirmDeleteQuestion} style={[styles.modalActionBtn, {backgroundColor: '#d32f2f'}]}>
                {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={[styles.modalActionBtnText, {color: '#fff'}]}>Delete</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={deleteSecModal.visible} transparent animationType="fade">
        <View style={styles.modalOverlayCenter}>
          <View style={styles.modalContentCenter}>
            <View style={styles.modalIconContainer}>
              <MaterialCommunityIcons name="folder-remove-outline" size={32} color="#d32f2f" />
            </View>
            <Text style={styles.modalTitleCenter}>Delete Section</Text>
            <Text style={styles.modalMessageCenter}>Are you sure you want to delete this section and all its contents?</Text>
            
            <View style={styles.modalActionRow}>
              <TouchableOpacity onPress={() => setDeleteSecModal({ visible: false, path: null })} style={[styles.modalActionBtn, {backgroundColor: '#f0f4f8'}]}>
                <Text style={[styles.modalActionBtnText, {color: colors.textSecondary}]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={confirmDeleteSection} style={[styles.modalActionBtn, {backgroundColor: '#d32f2f'}]}>
                {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={[styles.modalActionBtnText, {color: '#fff'}]}>Delete</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={bulkDeleteModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlayCenter}>
          <View style={styles.modalContentCenter}>
            <View style={styles.modalIconContainer}>
              <MaterialCommunityIcons name="delete-sweep-outline" size={32} color="#d32f2f" />
            </View>
            <Text style={styles.modalTitleCenter}>Bulk Delete</Text>
            <Text style={styles.modalMessageCenter}>Are you sure you want to delete {selectedQuestions.length} selected questions?</Text>
            
            <View style={styles.modalActionRow}>
              <TouchableOpacity onPress={() => setBulkDeleteModalVisible(false)} style={[styles.modalActionBtn, {backgroundColor: '#f0f4f8'}]}>
                <Text style={[styles.modalActionBtnText, {color: colors.textSecondary}]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={confirmBulkDelete} style={[styles.modalActionBtn, {backgroundColor: '#d32f2f'}]}>
                {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={[styles.modalActionBtnText, {color: '#fff'}]}>Delete</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={bulkMoveModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlayCenter}>
          <View style={[styles.modalContentCenter, {width: '90%', maxHeight: '80%', padding: 0}]}>
            <View style={[styles.modalHeader, {padding: 20, borderBottomWidth: 1, borderBottomColor: colors.border, marginBottom: 0, width: '100%'}]}>
              <Text style={styles.modalTitle}>Move {selectedQuestions.length} Questions</Text>
              <TouchableOpacity onPress={() => setBulkMoveModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{width: '100%', padding: 20}}>
              {sections.map((sec: any, sIdx: number) => (
                <View key={sec.sectionId || sIdx} style={{marginBottom: 16}}>
                  <TouchableOpacity 
                    style={styles.destNode} 
                    onPress={() => confirmBulkMove([sIdx])}
                  >
                    <MaterialCommunityIcons name="folder-outline" size={22} color={colors.primary} />
                    <Text style={styles.destNodeText}>{sec.title}</Text>
                  </TouchableOpacity>
                  {sec.subsections?.map((sub: any, subIdx: number) => (
                    <TouchableOpacity 
                      key={sub.sectionId || subIdx}
                      style={[styles.destNode, {marginLeft: 28, marginTop: 12}]} 
                      onPress={() => confirmBulkMove([sIdx, subIdx])}
                    >
                      <MaterialCommunityIcons name="folder-outline" size={20} color={colors.primaryDark} />
                      <Text style={[styles.destNodeText, {fontSize: 14}]}>{sub.title}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
              <View style={{height: 20}}/>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {selectedQuestions.length > 0 && (
        <View style={styles.bulkToolbar}>
          <View style={{flexDirection: 'row', alignItems: 'center'}}>
            <TouchableOpacity onPress={() => setSelectedQuestions([])} style={{marginRight: 12}}>
              <MaterialCommunityIcons name="close" size={24} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.bulkToolbarText}>{selectedQuestions.length} Selected</Text>
          </View>
          <View style={{flexDirection: 'row', gap: 20}}>
            <TouchableOpacity onPress={handleBulkMove}><MaterialCommunityIcons name="folder-move-outline" size={24} color="#fff"/></TouchableOpacity>
            <TouchableOpacity onPress={handleBulkDuplicate}><MaterialCommunityIcons name="content-copy" size={24} color="#fff"/></TouchableOpacity>
            <TouchableOpacity onPress={handleBulkDelete}><MaterialCommunityIcons name="trash-can-outline" size={24} color="#fff"/></TouchableOpacity>
          </View>
        </View>
      )}

      {/* Left-Hand Paper Outline Drawer */}
      <Modal visible={drawerVisible} transparent animationType="fade">
        <View style={styles.drawerOverlay}>
          <TouchableOpacity style={{flex: 1}} activeOpacity={1} onPress={() => setDrawerVisible(false)} />
          <View style={styles.drawerContent}>
            <View style={styles.drawerHeader}>
              <Text style={styles.drawerTitle}>Paper Outline</Text>
              <TouchableOpacity onPress={() => setDrawerVisible(false)}>
                <MaterialCommunityIcons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} style={{padding: 16}}>
              {sections.map((sec: any, sIdx: number) => (
                <View key={`drawer-sec-${sIdx}`} style={{marginBottom: 12}}>
                  <TouchableOpacity 
                    style={styles.drawerItem}
                    onPress={() => scrollToSection(`sec_${sIdx}`)}
                  >
                    <MaterialCommunityIcons name="folder-outline" size={20} color={colors.primary} style={{marginRight: 8}} />
                    <Text style={styles.drawerItemText} numberOfLines={1}>{sec.title}</Text>
                  </TouchableOpacity>
                  {sec.subsections?.map((sub: any, subIdx: number) => (
                    <TouchableOpacity 
                      key={`drawer-sub-${sIdx}-${subIdx}`}
                      style={[styles.drawerItem, {marginLeft: 24, marginTop: 8}]}
                      onPress={() => scrollToSection(`sec_${sIdx}`)}
                    >
                      <MaterialCommunityIcons name="folder-outline" size={16} color={colors.primaryDark} style={{marginRight: 8}} />
                      <Text style={[styles.drawerItemText, {fontSize: 13, color: colors.textSecondary}]} numberOfLines={1}>{sub.title}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
              <View style={{height: 40}}/>
            </ScrollView>
          </View>
        </View>
      </Modal>
      
      <Modal visible={!!showPicker} transparent animationType="fade">
        <View style={styles.modalOverlayCenter}>
          <View style={[styles.modalContentCenter, { width: '85%', padding: 20 }]}>
            {showPicker === 'date' && (
              <View style={{ width: '100%' }}>
                <CustomCalendar 
                  value={scheduledAt} 
                  minimumDate={new Date()} 
                  onChange={(selectedDate) => {
                    setScheduledAt(selectedDate);
                  }}
                />
                <TouchableOpacity 
                  onPress={() => setShowPicker(null)} 
                  style={{ backgroundColor: '#4a90e2', padding: 12, borderRadius: 12, alignItems: 'center', marginTop: 16 }}
                >
                  <Text style={{ color: '#fff', fontWeight: '700' }}>Confirm Date</Text>
                </TouchableOpacity>
              </View>
            )}

            {showPicker === 'time' && (
              <View style={{ width: '100%' }}>
                <CustomTimePicker 
                  value={scheduledAt || new Date()} 
                  minimumDate={new Date()}
                  onChange={(selectedDate) => {
                    setScheduledAt(selectedDate);
                  }}
                  onCancel={() => setShowPicker(null)}
                  onConfirm={() => setShowPicker(null)}
                />
              </View>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={!!errorModal} transparent animationType="fade">
        <View style={styles.modalOverlayCenter}>
          <View style={[styles.modalContentCenter, { width: '85%', padding: 24 }]}>
            <View style={styles.modalIconContainer}>
              <MaterialCommunityIcons name="clock-alert-outline" size={32} color="#ef4444" />
            </View>
            <Text style={styles.modalTitleCenter}>{errorModal?.title}</Text>
            <Text style={styles.modalMessageCenter}>{errorModal?.message}</Text>
            <TouchableOpacity 
              onPress={() => setErrorModal(null)} 
              style={{ backgroundColor: '#ef4444', paddingVertical: 12, paddingHorizontal: 32, borderRadius: 12 }}
            >
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Okay</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f7f9' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16, backgroundColor: '#fff', ...shadows.small, zIndex: 10 },
  backBtn: { marginRight: 16 },
  headerTitle: { ...typography.h4, fontWeight: '800', color: colors.primaryDark, flex: 1 },
  publishBtn: { backgroundColor: '#e3f2fd', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16 },
  publishBtnText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  
  content: { flex: 1, padding: 16 },
  
  examHeaderCompact: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border, marginBottom: 16 },
  examTitleCompact: { ...typography.h4, fontWeight: '800', color: colors.textPrimary, flexShrink: 1, lineHeight: 28 },
  examTitleInputCompact: { flex: 1, backgroundColor: '#f0f4f8', borderWidth: 1, borderColor: colors.primary, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, ...typography.h4, fontWeight: '800' },
  chipRow: { flexDirection: 'row', alignItems: 'center', paddingRight: 16, gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f5f5f5', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: '#e0e0e0', marginRight: 8 },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  editIconBtn: { marginLeft: 8, padding: 6, backgroundColor: '#f0f4f8', borderRadius: 20 },
  saveIconBtn: { marginLeft: 12, padding: 8, backgroundColor: colors.primary, borderRadius: 20 },
  
  sectionContainer: { marginBottom: 32 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  sectionHeaderLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  sectionIndicator: { width: 4, height: 24, backgroundColor: colors.primary, borderRadius: 2, marginRight: 12 },
  sectionTitle: { ...typography.h5, fontWeight: '800', color: colors.primaryDark },
  sectionTitleInput: { flex: 1, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.primary, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, ...typography.h5, fontWeight: '700', color: colors.primaryDark },
  
  addQBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#e3f2fd', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  addQBtnText: { color: colors.primary, fontSize: 12, fontWeight: '700', marginLeft: 4 },
  
  questionsList: { gap: 12 },
  emptySection: { padding: 32, backgroundColor: '#fff', borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed' },
  emptySectionText: { color: colors.textTertiary, marginTop: 12, fontWeight: '500' },
  
  qRowCompact: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  qRowCompactSelected: { backgroundColor: '#e3f2fd' },
  qRowCompactNum: { ...typography.caption, fontWeight: '800', color: colors.primaryDark, marginRight: 8, width: 28 },
  qRowCompactText: { ...typography.body, color: colors.textPrimary, flex: 1, fontSize: 13, lineHeight: 18 },
  qRowCompactMetaBadge: { paddingHorizontal: 8, paddingVertical: 4, backgroundColor: '#f5f5f5', borderRadius: 8, marginLeft: 6 },
  qRowCompactMetaText: { fontSize: 10, fontWeight: '700', color: colors.textSecondary },
  
  addSectionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 12, backgroundColor: '#fff', borderWidth: 1.5, borderColor: colors.border, borderRadius: 12, borderStyle: 'dashed' },
  addSectionText: { color: colors.textSecondary, fontWeight: '600', marginLeft: 6, fontSize: 13 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: Platform.OS === 'ios' ? 40 : 24 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { ...typography.h5, fontWeight: '800', color: colors.primaryDark },
  modalInput: { backgroundColor: '#f0f4f8', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, color: colors.primaryDark, ...typography.body, fontWeight: '600' },

  modalOverlayCenter: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContentCenter: { backgroundColor: '#fff', borderRadius: 24, padding: 24, width: '85%', alignItems: 'center', ...shadows.small },
  modalIconContainer: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#ffebee', justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  modalTitleCenter: { ...typography.h5, fontWeight: '800', color: colors.primaryDark, marginBottom: 8 },
  modalMessageCenter: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginBottom: 24 },
  modalActionRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', gap: 12 },
  modalActionBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  modalActionBtnText: { fontSize: 15, fontWeight: '700' },
  
  qCardSelected: { borderColor: colors.primary, backgroundColor: '#f0f8ff' },
  bulkToolbar: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: colors.primaryDark, padding: 16, paddingBottom: Platform.OS === 'ios' ? 32 : 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', zIndex: 100 },
  bulkToolbarText: { color: '#fff', ...typography.h6, fontWeight: '700' },
  destNode: { flexDirection: 'row', alignItems: 'center', padding: 12, backgroundColor: '#f4f6f8', borderRadius: 8 },
  destNodeText: { ...typography.body, fontWeight: '600', color: colors.primaryDark, marginLeft: 8 },
  
  drawerOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', flexDirection: 'row' },
  drawerContent: { width: 300, backgroundColor: '#fff', height: '100%', position: 'absolute', left: 0, top: 0, ...shadows.large },
  drawerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: colors.border },
  drawerTitle: { ...typography.h5, fontWeight: '800', color: colors.primaryDark },
  drawerItem: { flexDirection: 'row', alignItems: 'center' },
  drawerItemText: { ...typography.body, fontWeight: '700', color: colors.primaryDark, flex: 1 },
  
  reorderItem: { flexDirection: 'row', alignItems: 'center', padding: 12, marginBottom: 8, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
  reorderItemText: { ...typography.body, color: colors.primaryDark, flex: 1 }
});
