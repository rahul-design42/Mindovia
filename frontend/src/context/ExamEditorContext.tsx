import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

interface ExamEditorContextType {
  draftId: string | null;
  draft: any;
  loading: boolean;
  saving: boolean;
  setDraftId: (id: string) => void;
  updateExamData: (newData: any) => Promise<void>;
  publishExam: (latestData?: any) => Promise<void>;
  refreshDraft: () => Promise<void>;
}

const ExamEditorContext = createContext<ExamEditorContextType | undefined>(undefined);

export const ExamEditorProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [draftId, setDraftId] = useState<string | null>(null);
  const [draft, setDraft] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchDraft = async () => {
    if (!draftId) return;
    setLoading(true);
    try {
      const res = await api.get(`/drafts/${draftId}`);
      setDraft(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDraft();
  }, [draftId]);

  const updateExamData = async (newData: any) => {
    if (!draftId || !draft) return;
    
    // Optimistic update
    const prevDraft = { ...draft };
    const updatedDraft = { ...draft, examData: newData };
    setDraft(updatedDraft);
    
    setSaving(true);
    try {
      const response = await api.put(`/drafts/${draftId}`, { examData: newData });
      if (response.data && response.data.data) {
         setDraft(response.data.data);
      }
    } catch (err) {
      console.error(err);
      setDraft(prevDraft); // revert on failure
      throw err;
    } finally {
      setSaving(false);
    }
  };

  const publishDraft = async (latestData?: any) => {
    if (!draftId) return;
    const dataToPublish = latestData || draft?.examData;
    if (!dataToPublish) return;
    
    setSaving(true);
    try {
      await api.post(`/upsc/exams/import`, { jsonData: dataToPublish });
      await api.delete(`/drafts/${draftId}`);
    } catch (err) {
      throw err;
    } finally {
      setSaving(false);
    }
  };

  return (
    <ExamEditorContext.Provider value={{
      draftId,
      draft,
      loading,
      saving,
      setDraftId,
      updateExamData,
      publishExam: publishDraft,
      refreshDraft: fetchDraft
    }}>
      {children}
    </ExamEditorContext.Provider>
  );
};

export const useExamEditor = () => {
  const context = useContext(ExamEditorContext);
  if (!context) throw new Error('useExamEditor must be used within ExamEditorProvider');
  return context;
};
