import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, TextInput, KeyboardAvoidingView, Platform, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii, shadows } from '../../../../../../../theme';
import { Card } from '../../../../../../../components/common/Card';
import QuestionRenderer from '../../../../../../../components/QuestionRenderer';
import { useExamEditor } from '../../../../../../../context/ExamEditorContext';

export default function UnifiedQuestionEditorScreen() {
  const { id, sectionId, questionId } = useLocalSearchParams();
  const router = useRouter();
  const { draft, updateExamData } = useExamEditor();

  const [saving, setSaving] = useState(false);

  // Form State
  const [questionText, setQuestionText] = useState('');
  const [explanation, setExplanation] = useState('');
  const [marks, setMarks] = useState('');
  const [negativeMarks, setNegativeMarks] = useState('');
  
  // Polymorphic State
  const [questionType, setQuestionType] = useState('SINGLE_CORRECT');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [options, setOptions] = useState<{ id: string, text: string }[]>([]);
  const [expectedKeywords, setExpectedKeywords] = useState<string[]>([]);
  const [newKeyword, setNewKeyword] = useState('');
  const [modelAnswer, setModelAnswer] = useState('');
  const [evaluationType, setEvaluationType] = useState('AUTO');
  const [supportsImage, setSupportsImage] = useState(false);

  // Modal State
  const [fullscreenField, setFullscreenField] = useState<'questionText' | 'explanation' | null>(null);
  const [selection, setSelection] = useState({ start: 0, end: 0 });

  const insertMarkdown = (prefix: string, suffix: string) => {
    const text = fullscreenField === 'questionText' ? questionText : explanation;
    const { start, end } = selection;
    const pre = text.substring(0, start);
    const selected = text.substring(start, end);
    const post = text.substring(end);
    
    const newText = pre + prefix + selected + suffix + post;
    
    if (fullscreenField === 'questionText') {
      setQuestionText(newText);
    } else {
      setExplanation(newText);
    }
  };

  useEffect(() => {
    if (draft?.examData?.sections) {
      const secIdxStr = sectionId as string;
      const pathArray = secIdxStr.split('_').map(Number);
      const qIdx = parseInt(questionId as string);
      
      let sec = draft.examData.sections[pathArray[0]];
      if (pathArray.length === 2 && sec && sec.subsections) {
        sec = sec.subsections[pathArray[1]];
      }

      if (sec && sec.questions && sec.questions[qIdx]) {
        const q = sec.questions[qIdx];
        setQuestionText(q.questionText || '');
        setExplanation(q.explanation || '');
        setMarks(q.marks !== undefined ? String(q.marks) : '0');
        setNegativeMarks(q.negativeMarks !== undefined ? String(q.negativeMarks) : '0');
        
        setQuestionType(q.questionType || sec.questionType || 'SINGLE_CORRECT');
        setCorrectAnswer(q.correctAnswer || '');
        setExpectedKeywords(q.expectedKeywords || []);
        setModelAnswer(q.modelAnswer || '');
        setEvaluationType(q.evaluationType || 'AUTO');
        setSupportsImage(q.supportsImage || false);
        
        if (q.options) {
          const optsArray = Object.keys(q.options).map(k => ({ id: k, text: q.options[k] }));
          if (optsArray.length === 0) {
            setOptions([{id: 'A', text: ''}, {id: 'B', text: ''}, {id: 'C', text: ''}, {id: 'D', text: ''}]);
          } else {
            setOptions(optsArray);
          }
        } else {
          setOptions([{id: 'A', text: ''}, {id: 'B', text: ''}, {id: 'C', text: ''}, {id: 'D', text: ''}]);
        }
      }
    }
  }, [draft, sectionId, questionId]);

  const handleUpdateOption = (optId: string, text: string) => {
    setOptions(opts => opts.map(o => o.id === optId ? { ...o, text } : o));
  };

  const handleToggleCorrectAnswer = (optId: string) => {
    if (questionType === 'MULTIPLE_CORRECT') {
      const currentAnswers = correctAnswer ? correctAnswer.split(',') : [];
      if (currentAnswers.includes(optId)) {
        setCorrectAnswer(currentAnswers.filter(id => id !== optId).join(','));
      } else {
        setCorrectAnswer([...currentAnswers, optId].join(','));
      }
    } else {
      setCorrectAnswer(optId);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const secIdxStr = sectionId as string;
      const pathArray = secIdxStr.split('_').map(Number);
      const qIdx = parseInt(questionId as string);
      
      const optionsObj: any = {};
      options.forEach(o => {
        if (o.text.trim() !== '') {
          optionsObj[o.id] = o.text;
        }
      });

      const updatedDraft = JSON.parse(JSON.stringify(draft.examData)); // Deep copy
      
      let sec = updatedDraft.sections[pathArray[0]];
      if (pathArray.length === 2) {
        sec = sec.subsections[pathArray[1]];
      }

      const q = sec.questions[qIdx];
      
      q.questionText = questionText;
      q.explanation = explanation;
      q.marks = parseFloat(marks) || 0;
      q.negativeMarks = parseFloat(negativeMarks) || 0;
      
      q.questionType = questionType;
      q.evaluationType = evaluationType;
      q.supportsImage = supportsImage;

      if (questionType === 'SINGLE_CORRECT' || questionType === 'MULTIPLE_CORRECT') {
        q.correctAnswer = correctAnswer;
        q.options = optionsObj;
      } else if (questionType === 'DESCRIPTIVE') {
        q.modelAnswer = modelAnswer;
      }

      await updateExamData(updatedDraft);
      router.back();
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  if (!draft) return null;

  return (
    <SafeAreaView style={styles.container}>
      <Modal visible={fullscreenField !== null} animationType="slide">
        <SafeAreaView style={{flex: 1, backgroundColor: '#f4f6f8'}}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>{fullscreenField === 'questionText' ? 'Edit Question Text' : 'Edit Explanation'}</Text>
            <TouchableOpacity onPress={() => setFullscreenField(null)}>
              <Text style={styles.saveBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{flex: 1}}>
            <TextInput
              style={{flex: 1, padding: 20, ...typography.body, backgroundColor: '#fff', textAlignVertical: 'top'}}
              multiline
              autoFocus
              value={fullscreenField === 'questionText' ? questionText : explanation}
              onChangeText={(txt) => fullscreenField === 'questionText' ? setQuestionText(txt) : setExplanation(txt)}
              onSelectionChange={(e) => setSelection(e.nativeEvent.selection)}
            />
            <View style={styles.markdownToolbar}>
              <TouchableOpacity onPress={() => insertMarkdown('**', '**')} style={styles.toolbarBtn}>
                <MaterialCommunityIcons name="format-bold" size={24} color={colors.primaryDark} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => insertMarkdown('*', '*')} style={styles.toolbarBtn}>
                <MaterialCommunityIcons name="format-italic" size={24} color={colors.primaryDark} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => insertMarkdown('\n![Image Alt](https://placehold.co/600x400.png', ')\n')} style={styles.toolbarBtn}>
                <MaterialCommunityIcons name="image-outline" size={24} color={colors.primaryDark} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => insertMarkdown('\n$$ ', ' $$\n')} style={styles.toolbarBtn}>
                <MaterialCommunityIcons name="sigma" size={24} color={colors.primaryDark} />
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={{flex: 1}}>
          <Text style={styles.headerTitle} numberOfLines={1}>Edit Question</Text>
        </View>
        <TouchableOpacity onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator size="small" color={colors.primary} /> : <Text style={styles.saveBtnText}>Save</Text>}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{flex: 1}}>
        <ScrollView style={styles.content} contentContainerStyle={{paddingBottom: 40}}>
          
          <View style={styles.section}>
            <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8}}>
              <Text style={[styles.label, {marginBottom: 0}]}>Question Text</Text>
              <TouchableOpacity onPress={() => setFullscreenField('questionText')}>
                <MaterialCommunityIcons name="fullscreen" size={20} color={colors.primary} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={[styles.input, styles.textArea]}
              multiline
              value={questionText}
              onChangeText={setQuestionText}
              placeholder="Enter question text"
              textAlignVertical="top"
            />
          </View>

          <View style={styles.row}>
            <View style={[styles.section, {flex: 1, marginRight: 8}]}>
              <Text style={styles.label}>Marks (+)</Text>
              <TextInput style={styles.input} value={marks} onChangeText={setMarks} keyboardType="numeric" />
            </View>
            <View style={[styles.section, {flex: 1, marginLeft: 8}]}>
              <Text style={styles.label}>Negative (-)</Text>
              <TextInput style={styles.input} value={negativeMarks} onChangeText={setNegativeMarks} keyboardType="numeric" />
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Question Type</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap: 8, paddingBottom: 8}}>
              {['SINGLE_CORRECT', 'MULTIPLE_CORRECT', 'DESCRIPTIVE'].map((type) => (
                <TouchableOpacity 
                  key={type} 
                  style={[styles.typeChip, questionType === type && styles.typeChipActive]}
                  onPress={() => setQuestionType(type)}
                >
                  <Text style={[styles.typeChipText, questionType === type && styles.typeChipTextActive]}>{type.replace('_', ' ')}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {(questionType === 'SINGLE_CORRECT' || questionType === 'MULTIPLE_CORRECT') && options.length > 0 && (
            <View style={styles.section}>
              <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8}}>
                <Text style={styles.label}>Options</Text>
                <Text style={styles.label}>Correct</Text>
              </View>
              {options.map(opt => (
                <View key={opt.id} style={styles.optionRow}>
                  <View style={styles.optLetterBox}><Text style={styles.optLetterText}>{opt.id}</Text></View>
                  <TextInput 
                    style={[styles.input, {flex: 1, marginBottom: 0, marginRight: 12}]}
                    value={opt.text}
                    onChangeText={(txt) => handleUpdateOption(opt.id, txt)}
                    multiline
                  />
                  <TouchableOpacity onPress={() => handleToggleCorrectAnswer(opt.id)}>
                    <MaterialCommunityIcons 
                      name={questionType === 'MULTIPLE_CORRECT' ? (correctAnswer.split(',').includes(opt.id) ? "checkbox-marked" : "checkbox-blank-outline") : (correctAnswer === opt.id ? "radiobox-marked" : "radiobox-blank")} 
                      size={28} 
                      color={(questionType === 'MULTIPLE_CORRECT' ? correctAnswer.split(',').includes(opt.id) : correctAnswer === opt.id) ? colors.success : colors.textSecondary} 
                    />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          {questionType === 'DESCRIPTIVE' && (
            <View style={styles.section}>
              <Text style={styles.label}>Model Answer (For Evaluation)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                multiline
                value={modelAnswer}
                onChangeText={setModelAnswer}
                placeholder="Enter model answer..."
                textAlignVertical="top"
              />
            </View>
          )}


          <View style={styles.section}>
            <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8}}>
              <Text style={[styles.label, {marginBottom: 0}]}>Explanation</Text>
              <TouchableOpacity onPress={() => setFullscreenField('explanation')}>
                <MaterialCommunityIcons name="fullscreen" size={20} color={colors.primary} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={[styles.input, styles.textArea, {height: 120}]}
              multiline
              value={explanation}
              onChangeText={setExplanation}
              placeholder="Enter detailed explanation..."
              textAlignVertical="top"
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Live Preview</Text>
            <Card style={styles.previewCard}>
              <View style={{flexDirection:'row', marginBottom:16}}>
                <View style={styles.qNumBadgePreview}><Text style={styles.qNumBadgeTextPreview}>{parseInt(questionId as string) + 1}</Text></View>
                <View style={{flex: 1}}><QuestionRenderer content={questionText} /></View>
              </View>

              {(questionType === 'SINGLE_CORRECT' || questionType === 'MULTIPLE_CORRECT') && options.length > 0 && options.map((opt) => (
                opt.text.trim() ? (
                  <View key={opt.id} style={styles.optCardPreview}>
                    <View style={styles.optLetterBoxPreview}>
                      <Text style={styles.optLetterTextPreview}>{opt.id}</Text>
                    </View>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <QuestionRenderer content={opt.text} />
                    </View>
                  </View>
                ) : null
              ))}

              {questionType === 'DESCRIPTIVE' && (
                <View style={[styles.shortAnswerPreviewBox, { height: 100 }]}>
                   <Text style={{color: colors.textTertiary, fontStyle: 'italic'}}>Student Input Area (Descriptive Text / Uploads)</Text>
                </View>
              )}

              {explanation ? (
                 <View style={styles.explanationPreview}>
                   <Text style={styles.expTitlePreview}>Explanation</Text>
                   <QuestionRenderer content={explanation} />
                 </View>
              ) : null}
            </Card>
          </View>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 20, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border, ...shadows.small },
  backBtn: { marginRight: 16 },
  headerTitle: { flex: 1, ...typography.h3, fontWeight: '800', color: colors.textPrimary },
  saveBtnText: { ...typography.body, fontWeight: '700', color: colors.primary },
  content: { flex: 1, padding: 20 },
  section: { marginBottom: 20 },
  row: { flexDirection: 'row' },
  label: { ...typography.caption, fontWeight: '700', color: colors.primaryDark, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: borderRadii.m, padding: 12, ...typography.body, color: colors.textPrimary },
  textArea: { height: 100, paddingTop: 12 },
  optionRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  optLetterBox: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primaryDark, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  optLetterText: { ...typography.body, color: '#fff', fontWeight: '700' },
  previewCard: { padding: 16, backgroundColor: '#fff', borderRadius: borderRadii.l, borderWidth: 1, borderColor: colors.border },
  qNumBadgePreview: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  qNumBadgeTextPreview: { ...typography.caption, color: '#fff', fontWeight: '700' },
  optCardPreview: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 12, borderRadius: borderRadii.m, marginBottom: 8, borderWidth: 1, borderColor: colors.border },
  optLetterBoxPreview: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#f8f9fa', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  optLetterTextPreview: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  explanationPreview: { marginTop: 16, padding: 12, backgroundColor: '#e1f5fe', borderRadius: borderRadii.m },
  expTitlePreview: { ...typography.caption, color: colors.primaryDark, fontWeight: '700', marginBottom: 8 },
  markdownToolbar: { flexDirection: 'row', backgroundColor: '#e3f2fd', padding: 12, justifyContent: 'space-around', borderTopWidth: 1, borderTopColor: colors.border },
  toolbarBtn: { padding: 8, backgroundColor: '#fff', borderRadius: 8, ...shadows.small },
  typeChip: { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#f0f4f8', borderRadius: 20, borderWidth: 1, borderColor: 'transparent' },
  typeChipActive: { backgroundColor: '#e3f2fd', borderColor: colors.primary },
  typeChipText: { ...typography.caption, fontWeight: '700', color: colors.textSecondary },
  typeChipTextActive: { color: colors.primaryDark },
  keywordChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffebee', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  keywordText: { ...typography.caption, fontWeight: '700', color: '#d32f2f' },
  shortAnswerPreviewBox: { backgroundColor: '#f9f9f9', borderWidth: 1, borderColor: colors.border, borderRadius: borderRadii.m, padding: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 16, borderStyle: 'dashed' }
});
