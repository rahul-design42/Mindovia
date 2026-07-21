import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, TextInput, Alert, KeyboardAvoidingView, Platform, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii, shadows } from '../../../../../theme';
import { Card } from '../../../../../components/common/Card';
import QuestionRenderer from '../../../../../components/QuestionRenderer';
import api from '../../../../../services/api';

export default function AdminEditQuestionScreen() {
  const { id, questionId } = useLocalSearchParams();
  const router = useRouter();

  const [question, setQuestion] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form State
  const [questionText, setQuestionText] = useState('');
  const [explanation, setExplanation] = useState('');
  const [topic, setTopic] = useState('');
  const [marks, setMarks] = useState('');
  const [negativeMarks, setNegativeMarks] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [options, setOptions] = useState<{ id: string, text: string }[]>([]);

  // Modal State
  const [fullscreenField, setFullscreenField] = useState<'questionText' | 'explanation' | null>(null);

  useEffect(() => {
    const fetchQuestion = async () => {
      try {
        const res = await api.get(`/upsc/questions/${questionId}`);
        const q = res.data.data;
        setQuestion(q);
        setQuestionText(q.questionText || '');
        setExplanation(q.explanation || '');
        setTopic(q.topic || '');
        setMarks(q.marks ? String(q.marks) : '2');
        setNegativeMarks(q.negativeMarks ? String(q.negativeMarks) : '0');
        setCorrectAnswer(q.correctAnswer || '');
        
        if (q.options) {
          const optsArray = Object.keys(q.options).map(k => ({ id: k, text: q.options[k] }));
          setOptions(optsArray);
        }
      } catch (err) {
        console.error(err);
        Alert.alert('Error', 'Failed to load question details.');
      } finally {
        setLoading(false);
      }
    };
    fetchQuestion();
  }, [questionId]);

  const handleUpdateOption = (id: string, text: string) => {
    setOptions(opts => opts.map(o => o.id === id ? { ...o, text } : o));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const optionsObj: any = {};
      options.forEach(o => {
        if (o.text.trim() !== '') {
          optionsObj[o.id] = o.text;
        }
      });

      const updateData = {
        questionText,
        explanation,
        topic,
        marks: parseFloat(marks) || 2,
        negativeMarks: parseFloat(negativeMarks) || 0,
        correctAnswer,
        options: Object.keys(optionsObj).length > 0 ? optionsObj : undefined
      };

      await api.put(`/upsc/questions/${questionId}`, updateData);
      Alert.alert('Success', 'Question updated successfully', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Failed to update question');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !question) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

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
          <TextInput
            style={{flex: 1, padding: 20, ...typography.body, backgroundColor: '#fff', textAlignVertical: 'top'}}
            multiline
            autoFocus
            value={fullscreenField === 'questionText' ? questionText : explanation}
            onChangeText={(txt) => fullscreenField === 'questionText' ? setQuestionText(txt) : setExplanation(txt)}
          />
        </SafeAreaView>
      </Modal>

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={{flex: 1}}>
          <Text style={styles.headerTitle} numberOfLines={1}>Edit Question</Text>
          <Text style={styles.headerSubtitle} numberOfLines={1}>{question.questionId}</Text>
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

          <View style={styles.section}>
            <Text style={styles.label}>Topic</Text>
            <TextInput style={styles.input} value={topic} onChangeText={setTopic} placeholder="e.g. fundamental rights" />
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

          {options.length > 0 && (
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
                  <TouchableOpacity onPress={() => setCorrectAnswer(opt.id)}>
                    <MaterialCommunityIcons 
                      name={correctAnswer === opt.id ? "radiobox-marked" : "radiobox-blank"} 
                      size={28} 
                      color={correctAnswer === opt.id ? colors.success : colors.textSecondary} 
                    />
                  </TouchableOpacity>
                </View>
              ))}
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
            <Text style={styles.label}>Live Preview (Student View)</Text>
            <Card style={styles.previewCard}>
              <View style={{flexDirection:'row', marginBottom:16}}>
                <View style={styles.qNumBadgePreview}><Text style={styles.qNumBadgeTextPreview}>1</Text></View>
                <View style={{flex: 1}}><QuestionRenderer content={questionText} /></View>
              </View>

              {options.length > 0 && options.map((opt) => (
                <View key={opt.id} style={styles.optCardPreview}>
                  <View style={styles.optLetterBoxPreview}>
                    <Text style={styles.optLetterTextPreview}>{opt.id}</Text>
                  </View>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <QuestionRenderer content={opt.text} />
                  </View>
                </View>
              ))}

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
  headerSubtitle: { ...typography.caption, color: colors.textSecondary },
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
  expTitlePreview: { ...typography.caption, color: colors.primaryDark, fontWeight: '700', marginBottom: 8 }
});
