import React, { useState, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Modal, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as SecureStore from 'expo-secure-store';
import { colors, typography, borderRadii, spacing } from '../../../theme';
import api, { API_URL } from '../../../services/api';

export default function ImportPdfScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [selectedFile, setSelectedFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisData, setAnalysisData] = useState<any>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractionData, setExtractionData] = useState<any>(null);
  const [cleaning, setCleaning] = useState(false);
  const [cleaningData, setCleaningData] = useState<any>(null);
  const [detecting, setDetecting] = useState(false);
  const [languageData, setLanguageData] = useState<any>(null);
  const [bounding, setBounding] = useState(false);
  const [boundaryData, setBoundaryData] = useState<any>(null);
  const [parsing, setParsing] = useState(false);
  const [parsedData, setParsedData] = useState<any>(null);
  const [assigning, setAssigning] = useState(false);
  const [assignData, setAssignData] = useState<any>(null);
  const [building, setBuilding] = useState(false);
  const [buildData, setBuildData] = useState<any>(null);
  const [validating, setValidating] = useState(false);
  const [validateData, setValidateData] = useState<any>(null);
  const [committing, setCommitting] = useState(false);
  const [modalState, setModalState] = useState<{ visible: boolean, type: 'error' | 'success', title: string, message: string }>({ visible: false, type: 'error', title: '', message: '' });
  
  const xhrRef = useRef<XMLHttpRequest | null>(null);

  const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

  const handleSelectFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const file = result.assets[0];

      if (file.mimeType !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        setModalState({ visible: true, type: 'error', title: 'Invalid File', message: 'Please select a valid PDF document.' });
        return;
      }

      if (file.size && file.size > MAX_FILE_SIZE) {
        setModalState({ visible: true, type: 'error', title: 'File Too Large', message: `The selected PDF exceeds the 50MB limit. (Size: ${(file.size / (1024 * 1024)).toFixed(1)}MB)` });
        return;
      }

      setSelectedFile(file);
    } catch (err) {
      console.error('Document picker error:', err);
      setModalState({ visible: true, type: 'error', title: 'Error', message: 'Failed to pick document.' });
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    try {
      setUploading(true);
      setUploadProgress(0);
      setSessionId(null);

      const formData = new FormData();
      formData.append('pdf', {
        uri: selectedFile.uri,
        name: selectedFile.name,
        type: selectedFile.mimeType || 'application/pdf',
      } as any);

      const finalTitle = params.title ? (params.title as string) : (selectedFile.name.replace(/\.pdf$/i, '') || 'Untitled Exam');
      formData.append('title', finalTitle);
      if (params.category) formData.append('examType', params.category as string);
      if (params.durationMinutes) formData.append('durationMinutes', params.durationMinutes as string);

      const token = await SecureStore.getItemAsync('token');

      const xhr = new XMLHttpRequest();
      xhrRef.current = xhr;

      xhr.open('POST', `${API_URL}/exam-parser/upload`);
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const percentCompleted = Math.round((event.loaded * 100) / event.total);
          setUploadProgress(percentCompleted);
        }
      };

      xhr.onload = () => {
        setUploading(false);
        xhrRef.current = null;
        if (xhr.status === 201) {
          const responseObj = JSON.parse(xhr.responseText);
          setSessionId(responseObj.data.sessionId);
          setModalState({ visible: true, type: 'success', title: 'Upload Complete', message: 'Phase 1 Complete. File stored securely in the temporary workspace. Proceeding to Phase 2.' });
        } else if (xhr.status === 409) {
          const errorResponse = JSON.parse(xhr.responseText);
          setSessionId(errorResponse.data.sessionId);
          setModalState({ visible: true, type: 'success', title: 'Session Recovered', message: 'You already uploaded this exact document. We have successfully recovered your session. You can proceed to Phase 2, or click "Cancel Pipeline" below to delete it and start over.' });
        } else {
          try {
            const errorResponse = JSON.parse(xhr.responseText);
            setModalState({ visible: true, type: 'error', title: 'Upload Failed', message: errorResponse.message || 'Failed to upload the PDF.' });
          } catch (e) {
            setModalState({ visible: true, type: 'error', title: 'Upload Failed', message: 'Failed to upload the PDF.' });
          }
        }
      };

      xhr.onerror = () => {
        setUploading(false);
        xhrRef.current = null;
        setModalState({ visible: true, type: 'error', title: 'Upload Failed', message: 'Network request failed. Ensure the file path is accessible.' });
      };

      xhr.onabort = () => {
        setUploading(false);
        xhrRef.current = null;
        setModalState({ visible: true, type: 'error', title: 'Upload Cancelled', message: 'The upload was successfully aborted.' });
      };

      xhr.send(formData);

    } catch (err: any) {
      console.log('Upload error handled gracefully.');
      setModalState({ visible: true, type: 'error', title: 'Upload Failed', message: 'An unexpected error occurred during upload.' });
      setUploading(false);
    }
  };

  const cancelUpload = () => {
    if (xhrRef.current) {
        xhrRef.current.abort();
    } else if (sessionId) {
        api.post(`/exam-parser/cancel/${sessionId}`).then(() => {
            setModalState({ visible: true, type: 'success', title: 'Upload Cancelled', message: 'The session was successfully cancelled and deleted.' });
            setSessionId(null);
            setAnalysisData(null);
            setExtractionData(null);
            setCleaningData(null);
            setLanguageData(null);
            setBoundaryData(null);
            setParsedData(null);
            setAssignData(null);
            setBuildData(null);
            setValidateData(null);
            setSelectedFile(null);
        }).catch((e) => {
            setModalState({ visible: true, type: 'error', title: 'Error', message: 'Failed to cancel the session.' });
        });
    }
  };

  const handlePhase2Analysis = async () => {
    if (!sessionId) return;
    try {
        setAnalyzing(true);
        const res = await api.post(`/exam-parser/analyze-pdf/${sessionId}`);
        if (res.data?.success) {
            setAnalysisData(res.data.data);
            setModalState({ 
                visible: true, 
                type: 'success', 
                title: 'Phase 2 Complete', 
                message: `Analysis Finished.\nTotal Pages: ${res.data.data.totalPages}\nDocument Type: ${res.data.data.isScanned ? 'Scanned Images (Requires OCR)' : 'Digital Text'}\nReadability: ${(res.data.data.readabilityScore * 100).toFixed(1)}%\nReady for Phase 3 Extraction.` 
            });
        }
    } catch (e: any) {
        setModalState({ visible: true, type: 'error', title: 'Phase 2 Failed', message: e.response?.data?.message || 'Failed to analyze PDF structure.' });
    } finally {
        setAnalyzing(false);
    }
  };

  const handlePhase3Extract = async () => {
    if (!sessionId) return;
    try {
        setExtracting(true);
        const res = await api.post(`/exam-parser/extract-text/${sessionId}`);
        if (res.data?.success) {
            setExtractionData(res.data.data);
            setModalState({ 
                visible: true, 
                type: 'success', 
                title: 'Phase 3 Complete', 
                message: `Text Extraction Finished.\nExtracted ${res.data.data.pagesExtracted} pages.\nSample: "${res.data.data.sampleText}"\nReady for Phase 4 (Text Cleaning).` 
            });
        }
    } catch (e: any) {
        setModalState({ visible: true, type: 'error', title: 'Phase 3 Failed', message: e.response?.data?.message || 'Failed to extract text.' });
    } finally {
        setExtracting(false);
    }
  };

  const handlePhase4Clean = async () => {
    if (!sessionId) return;
    try {
        setCleaning(true);
        const res = await api.post(`/exam-parser/clean-text/${sessionId}`);
        if (res.data?.success) {
            setCleaningData(res.data.data);
            setModalState({ 
                visible: true, 
                type: 'success', 
                title: 'Phase 4 Complete', 
                message: `Text Cleaning Finished.\nProcessed ${res.data.data.totalCleanedChars} characters.\nSample: "${res.data.data.sampleCleanedText}"\nReady for Phase 5 (Language Detection).` 
            });
        }
    } catch (e: any) {
        setModalState({ visible: true, type: 'error', title: 'Phase 4 Failed', message: e.response?.data?.message || 'Failed to clean text.' });
    } finally {
        setCleaning(false);
    }
  };

  const handlePhase5Detect = async () => {
    if (!sessionId) return;
    try {
        setDetecting(true);
        const res = await api.post(`/exam-parser/detect-language/${sessionId}`);
        if (res.data?.success) {
            setLanguageData(res.data.data);
            setModalState({ 
                visible: true, 
                type: 'success', 
                title: 'Phase 5 Complete', 
                message: `Language Detection Finished.\nOverall Document Language: ${res.data.data.overallLanguage}\nEnglish Characters: ${res.data.data.totalEnglishChars}\nHindi Characters: ${res.data.data.totalHindiChars}\nReady for Phase 6 (Boundary Detection).` 
            });
        }
    } catch (e: any) {
        setModalState({ visible: true, type: 'error', title: 'Phase 5 Failed', message: e.response?.data?.message || 'Failed to detect language.' });
    } finally {
        setDetecting(false);
    }
  };

  const handlePhase6Boundaries = async () => {
    if (!sessionId) return;
    try {
        setBounding(true);
        const res = await api.post(`/exam-parser/detect-boundaries/${sessionId}`);
        if (res.data?.success) {
            setBoundaryData(res.data.data);
            setModalState({ 
                visible: true, 
                type: 'success', 
                title: 'Phase 6 Complete', 
                message: `Boundary Detection Finished.\nFound ${res.data.data.totalBlocksFound} distinct question blocks.\nSample Block:\n"${res.data.data.sampleBlock}"\nReady for Phase 7 (Parsing).` 
            });
        }
    } catch (e: any) {
        setModalState({ visible: true, type: 'error', title: 'Phase 6 Failed', message: e.response?.data?.message || 'Failed to detect boundaries.' });
    } finally {
        setBounding(false);
    }
  };

  const handlePhase7Parse = async () => {
    if (!sessionId) return;
    try {
        setParsing(true);
        const res = await api.post(`/exam-parser/parse-questions/${sessionId}`);
        if (res.data?.success) {
            setParsedData(res.data.data);
            setModalState({ 
                visible: true, 
                type: 'success', 
                title: 'Phase 7 Complete', 
                message: `Sub-Component Parsing Finished.\nSuccessfully deconstructed ${res.data.data.totalParsed} questions.\nSample:\nQ: "${res.data.data.sampleParsed?.questionText?.substring(0, 50)}..."\nOptions Found: ${res.data.data.sampleParsed?.options?.length || 0}\nReady for Phase 8 (Subject Assignment).` 
            });
        }
    } catch (e: any) {
        setModalState({ visible: true, type: 'error', title: 'Phase 7 Failed', message: e.response?.data?.message || 'Failed to parse questions.' });
    } finally {
        setParsing(false);
    }
  };

  const handlePhase8Assign = async () => {
    if (!sessionId) return;
    try {
        setAssigning(true);
        const res = await api.post(`/exam-parser/assign-subjects/${sessionId}`);
        if (res.data?.success) {
            setAssignData(res.data.data);
            setModalState({ 
                visible: true, 
                type: 'success', 
                title: 'Phase 8 Complete', 
                message: `AI Subject Assignment Finished.\nSuccessfully analyzed and mapped ${res.data.data.totalAssigned} questions to distinct academic subjects.\nSample subject identified: "${res.data.data.sampleSubject}"\nReady for Phase 9 (Metadata Parsing).` 
            });
        }
    } catch (e: any) {
        setModalState({ visible: true, type: 'error', title: 'Phase 8 Failed', message: e.response?.data?.message || 'Failed to assign subjects.' });
    } finally {
        setAssigning(false);
    }
  };

  const handlePhase9Build = async () => {
    if (!sessionId) return;
    try {
        setBuilding(true);
        const res = await api.post(`/exam-parser/build-json/${sessionId}`);
        if (res.data?.success) {
            setBuildData(res.data.data);
            setModalState({ 
                visible: true, 
                type: 'success', 
                title: 'Phase 9 Complete', 
                message: `JSON Builder Finished.\nSuccessfully compiled ${res.data.data.totalBuilt} strictly typed DB documents.\nReady for Phase 10 (Validation).` 
            });
        }
    } catch (e: any) {
        setModalState({ visible: true, type: 'error', title: 'Phase 9 Failed', message: e.response?.data?.message || 'Failed to build JSON schema.' });
    } finally {
        setBuilding(false);
    }
  };

  const handlePhase10Validate = async () => {
    if (!sessionId) return;
    try {
        setValidating(true);
        const res = await api.post(`/exam-parser/validate/${sessionId}`);
        if (res.data?.success) {
            setValidateData(res.data.data);
            setModalState({ 
                visible: true, 
                type: 'success', 
                title: 'Phase 10 Complete', 
                message: `Validation Engine Finished.\nFound ${res.data.data.totalErrors} Critical Errors and ${res.data.data.totalWarnings} Warnings across the 109 questions.\nReady for Editor Handoff.` 
            });
        }
    } catch (e: any) {
        setModalState({ visible: true, type: 'error', title: 'Phase 10 Failed', message: e.response?.data?.message || 'Failed to run validation engine.' });
    } finally {
        setValidating(false);
    }
  };

  const handlePhase11Commit = async () => {
    if (!sessionId) return;
    try {
        setCommitting(true);
        const res = await api.post(`/exam-parser/commit/${sessionId}`);
        if (res.data?.success && res.data.data?.examId) {
            router.push(`/editor/exam/${res.data.data.examId}`);
        }
    } catch (e: any) {
        setModalState({ visible: true, type: 'error', title: 'Phase 11 Failed', message: e.response?.data?.message || 'Failed to commit exam to database.' });
        setCommitting(false);
    }
  };

  const renderModal = () => (
    <Modal visible={modalState.visible} transparent animationType="fade">
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
        <View style={{ backgroundColor: '#fff', borderRadius: 16, padding: 24, width: '100%', maxWidth: 400, maxHeight: '80%', alignItems: 'center' }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: modalState.type === 'error' ? '#fee2e2' : '#dcfce7', justifyContent: 'center', alignItems: 'center', marginBottom: 16 }}>
            <MaterialCommunityIcons name={modalState.type === 'error' ? 'alert' : 'check-circle'} size={24} color={modalState.type === 'error' ? '#ef4444' : '#10b981'} />
          </View>
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#1f2937', marginBottom: 8, textAlign: 'center' }}>{modalState.title}</Text>
          <ScrollView style={{ width: '100%', maxHeight: 300, marginBottom: 24 }} showsVerticalScrollIndicator={true}>
            <Text style={{ fontSize: 14, color: '#4b5563', textAlign: 'center' }}>{modalState.message}</Text>
          </ScrollView>
          <TouchableOpacity 
            style={{ backgroundColor: modalState.type === 'error' ? '#ef4444' : '#10b981', paddingVertical: 12, paddingHorizontal: 24, borderRadius: 8, width: '100%', alignItems: 'center' }}
            onPress={() => {
              setModalState({ ...modalState, visible: false });
              if (modalState.title === 'Phase 2 Complete') {
                 // Stop pipeline here for now
              }
            }}
          >
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>Understood</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  return (
    <SafeAreaView style={styles.container}>
      {renderModal()}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Import from PDF</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.infoCard}>
          <MaterialCommunityIcons name="information-outline" size={20} color={colors.primary} style={{ marginRight: 8, marginTop: 2 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.infoTitle}>Pipeline Status</Text>
            <Text style={styles.infoText}>
              {validateData
                ? `Phase 10 Complete. Validation found ${validateData.totalErrors} Errors and ${validateData.totalWarnings} Warnings. Ready for Editor Review.`
                : buildData
                  ? `Phase 9 Complete. Compiled ${buildData.totalBuilt} strict JSON documents. Ready for Phase 10.`
                  : assignData
                    ? `Phase 8 Complete. Subjects assigned to ${assignData.totalAssigned} questions. Ready for Phase 9.`
                    : parsedData
                      ? `Phase 7 Complete. Deconstructed ${parsedData.totalParsed} questions. Ready for Phase 8.`
                      : boundaryData
                        ? `Phase 6 Complete. Extracted ${boundaryData.totalBlocksFound} blocks. Ready for Phase 7.`
                        : languageData
                          ? `Phase 5 Complete. Language detected: ${languageData.overallLanguage}. Ready for Phase 6.`
                          : cleaningData
                            ? 'Phase 4 Complete. Text cleaned and normalized. Ready for Phase 5.'
                            : extractionData
                              ? 'Phase 3 Complete. Raw text extracted successfully. Ready for Phase 4.'
                              : analysisData 
                                ? 'Phase 2 Complete. Document is analyzed and ready for Phase 3.'
                                : sessionId 
                                  ? 'Phase 1 Complete. File safely stored. Ready for Phase 2 Analysis.'
                                  : 'Phase 1: Secure Upload Engine. Ensure file is under 50MB.'}
            </Text>
          </View>
        </View>

        <TouchableOpacity 
          style={[styles.uploadBox, selectedFile && styles.uploadBoxSelected]} 
          onPress={handleSelectFile}
          disabled={uploading}
        >
          <View style={styles.uploadIconContainer}>
            <MaterialCommunityIcons 
              name={selectedFile ? "file-pdf-box" : "cloud-upload"} 
              size={48} 
              color={selectedFile ? '#6b21a8' : colors.textSecondary} 
            />
          </View>
          
          {selectedFile ? (
            <>
              <Text style={styles.fileName}>{selectedFile.name}</Text>
              <Text style={styles.fileSize}>
                {selectedFile.size ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB` : 'Unknown size'}
              </Text>
              {!uploading && <Text style={styles.changeFileText}>Tap to change file</Text>}
            </>
          ) : (
            <>
              <Text style={styles.uploadBoxTitle}>Select PDF Document</Text>
              <Text style={styles.uploadBoxSubtitle}>Tap to browse files</Text>
            </>
          )}
        </TouchableOpacity>

        {uploading && (
          <View style={styles.progressContainer}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
              <Text style={styles.progressText}>Uploading...</Text>
              <Text style={styles.progressText}>{uploadProgress}%</Text>
            </View>
            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, { width: `${uploadProgress}%` }]} />
            </View>
          </View>
        )}
      </View>

      <View style={styles.footer}>
        {!sessionId ? (
            <TouchableOpacity 
              style={[styles.submitBtn, (!selectedFile || uploading) && styles.submitBtnDisabled, { flex: 1 }]} 
              onPress={handleUpload} 
              disabled={!selectedFile || uploading}
            >
              {uploading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <MaterialCommunityIcons name="cloud-upload-outline" size={20} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.submitBtnText}>Start Phase 1: Upload</Text>
                </>
              )}
            </TouchableOpacity>
        ) : !analysisData ? (
            <TouchableOpacity 
              style={[styles.submitBtn, analyzing && styles.submitBtnDisabled, { flex: 1, backgroundColor: '#2563eb' }]} 
              onPress={handlePhase2Analysis} 
              disabled={analyzing}
            >
              {analyzing ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <MaterialCommunityIcons name="magnify-scan" size={20} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.submitBtnText}>Start Phase 2: Analyze</Text>
                </>
              )}
            </TouchableOpacity>
        ) : !extractionData ? (
            <TouchableOpacity 
              style={[styles.submitBtn, extracting && styles.submitBtnDisabled, { flex: 1, backgroundColor: '#8b5cf6' }]} 
              onPress={handlePhase3Extract} 
              disabled={extracting}
            >
              {extracting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <MaterialCommunityIcons name="file-document-outline" size={20} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.submitBtnText}>Start Phase 3: Extract Text</Text>
                </>
              )}
            </TouchableOpacity>
        ) : !cleaningData ? (
            <TouchableOpacity 
              style={[styles.submitBtn, cleaning && styles.submitBtnDisabled, { flex: 1, backgroundColor: '#f59e0b' }]} 
              onPress={handlePhase4Clean} 
              disabled={cleaning}
            >
              {cleaning ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <MaterialCommunityIcons name="broom" size={20} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.submitBtnText}>Start Phase 4: Clean Text</Text>
                </>
              )}
            </TouchableOpacity>
        ) : !languageData ? (
            <TouchableOpacity 
              style={[styles.submitBtn, detecting && styles.submitBtnDisabled, { flex: 1, backgroundColor: '#10b981' }]} 
              onPress={handlePhase5Detect} 
              disabled={detecting}
            >
              {detecting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <MaterialCommunityIcons name="translate" size={20} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.submitBtnText}>Start Phase 5: Detect Lang</Text>
                </>
              )}
            </TouchableOpacity>
        ) : !boundaryData ? (
            <TouchableOpacity 
              style={[styles.submitBtn, bounding && styles.submitBtnDisabled, { flex: 1, backgroundColor: '#ec4899' }]} 
              onPress={handlePhase6Boundaries} 
              disabled={bounding}
            >
              {bounding ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <MaterialCommunityIcons name="scissors-cutting" size={20} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.submitBtnText}>Start Phase 6: Boundaries</Text>
                </>
              )}
            </TouchableOpacity>
        ) : !parsedData ? (
            <TouchableOpacity 
              style={[styles.submitBtn, parsing && styles.submitBtnDisabled, { flex: 1, backgroundColor: '#06b6d4' }]} 
              onPress={handlePhase7Parse} 
              disabled={parsing}
            >
              {parsing ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <MaterialCommunityIcons name="puzzle-outline" size={20} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.submitBtnText}>Start Phase 7: Parse</Text>
                </>
              )}
            </TouchableOpacity>
        ) : !assignData ? (
            <TouchableOpacity 
              style={[styles.submitBtn, assigning && styles.submitBtnDisabled, { flex: 1, backgroundColor: '#8b5cf6' }]} 
              onPress={handlePhase8Assign} 
              disabled={assigning}
            >
              {assigning ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <MaterialCommunityIcons name="brain" size={20} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.submitBtnText}>Start Phase 8: AI Subjects</Text>
                </>
              )}
            </TouchableOpacity>
        ) : !buildData ? (
            <TouchableOpacity 
              style={[styles.submitBtn, building && styles.submitBtnDisabled, { flex: 1, backgroundColor: '#3b82f6' }]} 
              onPress={handlePhase9Build} 
              disabled={building}
            >
              {building ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <MaterialCommunityIcons name="database-cog" size={20} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.submitBtnText}>Start Phase 9: JSON Build</Text>
                </>
              )}
            </TouchableOpacity>
        ) : (
            <TouchableOpacity 
              style={[styles.submitBtn, committing && styles.submitBtnDisabled, { flex: 1, backgroundColor: '#10b981' }]} 
              onPress={handlePhase11Commit} 
              disabled={committing}
            >
              {committing ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <MaterialCommunityIcons name="content-save-check" size={20} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.submitBtnText}>Open Exam Editor</Text>
                </>
              )}
            </TouchableOpacity>
        )}

        {(uploading || sessionId) && (
             <TouchableOpacity 
             style={[styles.submitBtn, { backgroundColor: '#ef4444', marginLeft: 12 }]} 
             onPress={cancelUpload} 
           >
             <Text style={styles.submitBtnText}>Cancel Pipeline</Text>
           </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { flexDirection: 'row', alignItems: 'center', padding: spacing.l, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { marginRight: spacing.m },
  headerTitle: { ...typography.h4, fontWeight: '800', color: colors.primaryDark },
  
  content: { flex: 1, padding: spacing.l },
  
  infoCard: { flexDirection: 'row', backgroundColor: '#eef2ff', padding: spacing.m, borderRadius: borderRadii.m, borderWidth: 1, borderColor: '#c7d2fe', marginBottom: spacing.xl },
  infoTitle: { ...typography.body, fontWeight: '700', color: '#3730a3', marginBottom: 4 },
  infoText: { ...typography.caption, color: '#4338ca', lineHeight: 20 },
  
  uploadBox: { backgroundColor: '#fff', borderWidth: 2, borderColor: colors.border, borderStyle: 'dashed', borderRadius: borderRadii.l, padding: spacing.xl, alignItems: 'center', justifyContent: 'center', minHeight: 250 },
  uploadBoxSelected: { borderColor: '#d8b4fe', backgroundColor: '#faf5ff', borderStyle: 'solid' },
  uploadIconContainer: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#f8f9fc', justifyContent: 'center', alignItems: 'center', marginBottom: spacing.m },
  uploadBoxTitle: { ...typography.h6, fontWeight: '700', color: colors.textPrimary, marginBottom: 4 },
  uploadBoxSubtitle: { ...typography.body, color: colors.textSecondary },
  
  fileName: { ...typography.body, fontWeight: '700', color: '#6b21a8', textAlign: 'center', marginBottom: 4 },
  fileSize: { ...typography.caption, color: colors.textSecondary, marginBottom: 16 },
  changeFileText: { ...typography.caption, color: colors.primary, fontWeight: '600' },

  progressContainer: { marginTop: spacing.xl, backgroundColor: '#fff', padding: spacing.m, borderRadius: borderRadii.m, borderWidth: 1, borderColor: colors.border },
  progressText: { ...typography.caption, fontWeight: '700', color: colors.textPrimary },
  progressBarBg: { height: 8, backgroundColor: '#e2e8f0', borderRadius: 4, overflow: 'hidden' },
  progressBarFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 4 },

  footer: { padding: spacing.l, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row' },
  submitBtn: { backgroundColor: '#6b21a8', padding: spacing.m, borderRadius: borderRadii.m, alignItems: 'center', flexDirection: 'row', justifyContent: 'center' },
  submitBtnDisabled: { opacity: 0.5 },
  submitBtnText: { color: '#fff', ...typography.body, fontWeight: '700' }
});
