import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { colors, typography, borderRadii } from '../../theme';
import api from '../../services/api';

export default function AdminPapersScreen() {
  const router = useRouter();
  const [papers, setPapers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      const fetchExams = async () => {
        try {
          setLoading(true);
          const res = await api.get('/upsc/exams?admin=true');
          setPapers(res.data.data);
        } catch (e: any) {
          console.error(e);
          Alert.alert('Error', 'Failed to fetch exams');
        } finally {
          setLoading(false);
        }
      };
      fetchExams();
    }, [])
  );

  const handleUpload = () => {
    router.push('/(admin)/import');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Exam Management</Text>
      </View>

      <View style={styles.content}>
        <TouchableOpacity style={styles.uploadBtn} onPress={handleUpload}>
          <MaterialCommunityIcons name="upload" size={20} color="#fff" />
          <Text style={styles.uploadBtnText}>Import New Exam (JSON)</Text>
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>Imported Exams</Text>
        
        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 20 }} />
        ) : (
          <FlatList
            data={papers}
            keyExtractor={(item) => item._id}
            renderItem={({ item }) => (
              <TouchableOpacity 
                style={styles.paperCard} 
                onPress={() => router.push(`/(admin)/exam/${item._id}`)}
              >
                <View style={{flex: 1}}>
                  <Text style={styles.paperTitle}>{item.title}</Text>
                  <Text style={styles.paperMeta}>
                    {[
                      item.year,
                      item.examType && item.examType.toLowerCase() !== 'unknown' ? item.examType : null,
                      `${item.totalQuestions} Questions`
                    ].filter(Boolean).join(' • ')}
                  </Text>
                  <Text style={[styles.paperStatus, item.status === 'published' ? {color: colors.success} : {}]}>
                    Status: {item.status.toUpperCase()}
                  </Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
            ListEmptyComponent={<Text style={styles.emptyText}>No exams imported yet.</Text>}
            contentContainerStyle={{ paddingBottom: 20 }}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 20, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { marginRight: 16 },
  headerTitle: { ...typography.h3, fontWeight: '800', color: colors.textPrimary },
  content: { flex: 1, padding: 20 },
  uploadBtn: { flexDirection: 'row', backgroundColor: colors.primaryDark, padding: 16, borderRadius: borderRadii.m, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  uploadBtnText: { color: '#fff', fontWeight: '700', fontSize: 16, marginLeft: 8 },
  sectionTitle: { ...typography.h4, fontWeight: '700', marginBottom: 12 },
  paperCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 16, borderRadius: borderRadii.m, marginBottom: 12 },
  paperTitle: { fontWeight: '700', fontSize: 16 },
  paperMeta: { color: colors.textSecondary, marginTop: 4 },
  paperStatus: { color: colors.primary, marginTop: 8, fontWeight: '600' },
  deleteBtn: { padding: 8, marginRight: 4 },
  emptyText: { textAlign: 'center', color: colors.textSecondary, marginTop: 20 }
});
