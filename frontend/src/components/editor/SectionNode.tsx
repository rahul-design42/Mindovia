import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ActivityIndicator, Modal } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii, shadows } from '../../theme';

interface SectionNodeProps {
  section: any;
  depth: number;
  path: number[];
  saving: boolean;
  onUpdateField: (path: number[], field: string, value: any) => void;
  onAddQuestion: (path: number[]) => void;
  onAddSubsection?: (path: number[]) => void;
  onDeleteSection?: (path: number[]) => void;
  renderQuestion: (q: any, path: number[], qIdx: number) => React.ReactNode;
}

export const SectionNode: React.FC<SectionNodeProps> = ({ 
  section, depth, path, saving, onUpdateField, onAddQuestion, onAddSubsection, onDeleteSection, renderQuestion 
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [newTitle, setNewTitle] = useState(section.title);
  
  const [menuVisible, setMenuVisible] = useState(false);
  const [editingDesc, setEditingDesc] = useState(false);
  const [newDesc, setNewDesc] = useState(section.description || '');
  
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [attemptRule, setAttemptRule] = useState(section.attemptRule || 'ALL');
  const [attemptCount, setAttemptCount] = useState(section.attemptCount ? String(section.attemptCount) : '');

  const handleSaveTitle = () => {
    if (newTitle.trim()) {
      onUpdateField(path, 'title', newTitle);
    }
    setEditingTitle(false);
  };

  const handleSaveDesc = () => {
    onUpdateField(path, 'description', newDesc);
    setEditingDesc(false);
  };

  const handleSaveSettings = () => {
    onUpdateField(path, 'attemptRule', attemptRule);
    onUpdateField(path, 'attemptCount', attemptCount ? parseInt(attemptCount) : undefined);
    setSettingsVisible(false);
  };

  return (
    <View style={[styles.sectionContainer, { marginLeft: depth * 16 }]}>
      <View style={{ marginBottom: 16 }}>
        <View style={styles.sectionHeaderTop}>
          <View style={styles.sectionHeaderLeft}>
            <TouchableOpacity onPress={() => setCollapsed(!collapsed)} style={{ marginRight: 8, padding: 4 }}>
              <MaterialCommunityIcons name={collapsed ? "chevron-right" : "chevron-down"} size={24} color={colors.primary} />
            </TouchableOpacity>
            <View style={styles.sectionIndicator} />
            {editingTitle ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <TextInput
                  style={styles.sectionTitleInput}
                  value={newTitle}
                  onChangeText={setNewTitle}
                  autoFocus
                />
                <TouchableOpacity onPress={handleSaveTitle} style={{ marginLeft: 8 }} disabled={saving}>
                  {saving ? <ActivityIndicator size="small" color={colors.primary} /> : <MaterialCommunityIcons name="check-circle" size={24} color={colors.primary} />}
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setEditingTitle(false)} style={{ marginLeft: 8 }}>
                  <MaterialCommunityIcons name="close-circle" size={24} color={colors.textTertiary} />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <Text style={[styles.sectionTitle, { flexShrink: 1 }]} numberOfLines={2}>{section.title}</Text>
                <TouchableOpacity onPress={() => { setEditingTitle(true); setNewTitle(section.title); }} style={{ marginLeft: 10, padding: 4 }}>
                  <MaterialCommunityIcons name="pencil-outline" size={16} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Overflow Menu Button */}
          <TouchableOpacity style={{ padding: 6, marginLeft: 8 }} onPress={() => setMenuVisible(true)}>
            <MaterialCommunityIcons name="dots-horizontal" size={24} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Description Renderer */}
        {!collapsed && (
          <View style={styles.descriptionContainer}>
            {editingDesc ? (
              <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                <TextInput
                  style={styles.descriptionInput}
                  value={newDesc}
                  onChangeText={setNewDesc}
                  multiline
                  autoFocus
                  placeholder="Enter optional description..."
                />
                <TouchableOpacity onPress={handleSaveDesc} style={styles.descActionBtn} disabled={saving}>
                  {saving ? <ActivityIndicator size="small" color={colors.primary} /> : <MaterialCommunityIcons name="check" size={18} color="#fff" />}
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setEditingDesc(false)} style={[styles.descActionBtn, { backgroundColor: '#f0f4f8', marginLeft: 4 }]}>
                  <MaterialCommunityIcons name="close" size={18} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            ) : (
              section.description ? (
                <Text style={styles.descriptionText}>{section.description}</Text>
              ) : null
            )}
          </View>
        )}
        
        {/* Rule Display Renderer */}
        {!collapsed && section.attemptRule && section.attemptRule !== 'ALL' && (
          <View style={[styles.descriptionContainer, { marginTop: 0 }]}>
             <View style={styles.ruleBadge}>
               <MaterialCommunityIcons name="shield-check-outline" size={14} color="#0277bd" />
               <Text style={styles.ruleBadgeText}>
                 {section.attemptRule === 'AT_LEAST' ? 'Attempt At Least' : 'Attempt Exactly'} {section.attemptCount} Questions
               </Text>
             </View>
          </View>
        )}
      </View>

      {/* Overflow Menu Bottom Sheet */}
      <Modal visible={menuVisible} transparent animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setMenuVisible(false)}>
          <View style={styles.modalContent}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>{depth === 0 ? 'Section Actions' : 'Subsection Actions'}</Text>
            
            <TouchableOpacity style={styles.menuAction} onPress={() => { setMenuVisible(false); setEditingTitle(true); }}>
              <MaterialCommunityIcons name="pencil-outline" size={22} color={colors.textPrimary} style={{ marginRight: 12 }} />
              <Text style={styles.menuActionText}>Rename {depth === 0 ? 'Section' : 'Subsection'}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.menuAction} onPress={() => { setMenuVisible(false); setEditingDesc(true); }}>
              <MaterialCommunityIcons name="text-box-edit-outline" size={22} color={colors.textPrimary} style={{ marginRight: 12 }} />
              <Text style={styles.menuActionText}>{section.description ? 'Edit' : 'Add'} Description</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.menuAction} onPress={() => { setMenuVisible(false); setSettingsVisible(true); }}>
              <MaterialCommunityIcons name="cog-outline" size={22} color={colors.textPrimary} style={{ marginRight: 12 }} />
              <Text style={styles.menuActionText}>Section Rules</Text>
            </TouchableOpacity>

            {depth === 0 && onAddSubsection && (
              <TouchableOpacity style={styles.menuAction} onPress={() => { setMenuVisible(false); onAddSubsection(path); }}>
                <MaterialCommunityIcons name="folder-plus-outline" size={22} color={colors.primary} style={{ marginRight: 12 }} />
                <Text style={[styles.menuActionText, { color: colors.primary }]}>Add Subsection</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.menuAction} onPress={() => { setMenuVisible(false); onAddQuestion(path); }}>
              <MaterialCommunityIcons name="plus-box-outline" size={22} color={colors.primary} style={{ marginRight: 12 }} />
              <Text style={[styles.menuActionText, { color: colors.primary }]}>Add Question</Text>
            </TouchableOpacity>

            {onDeleteSection && (
              <TouchableOpacity style={[styles.menuAction, { borderBottomWidth: 0, marginTop: 12 }]} onPress={() => { setMenuVisible(false); onDeleteSection(path); }}>
                <MaterialCommunityIcons name="trash-can-outline" size={22} color="#d32f2f" style={{ marginRight: 12 }} />
                <Text style={[styles.menuActionText, { color: '#d32f2f' }]}>Delete {depth === 0 ? 'Section' : 'Subsection'}</Text>
              </TouchableOpacity>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Section Settings Modal */}
      <Modal visible={settingsVisible} transparent animationType="fade">
        <View style={[styles.modalOverlay, { justifyContent: 'center', alignItems: 'center' }]}>
          <View style={[styles.modalContent, { width: '90%', borderRadius: 24, paddingBottom: 24 }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <Text style={styles.modalTitle}>Section Rules</Text>
              <TouchableOpacity onPress={() => setSettingsVisible(false)}>
                <MaterialCommunityIcons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            
            <Text style={{ ...typography.body, fontWeight: '700', color: colors.primaryDark, marginBottom: 8 }}>Attempt Rule</Text>
            <View style={{ flexDirection: 'row', marginBottom: 16 }}>
              {['ALL', 'AT_LEAST', 'EXACTLY'].map(rule => (
                <TouchableOpacity 
                  key={rule} 
                  style={[styles.ruleBtn, attemptRule === rule && styles.ruleBtnActive]}
                  onPress={() => setAttemptRule(rule)}
                >
                  <Text style={[styles.ruleBtnText, attemptRule === rule && styles.ruleBtnTextActive]}>
                    {rule.replace('_', ' ')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {attemptRule !== 'ALL' && (
              <View style={{ marginBottom: 24 }}>
                <Text style={{ ...typography.body, fontWeight: '700', color: colors.primaryDark, marginBottom: 8 }}>Target Question Count</Text>
                <TextInput
                  style={styles.ruleInput}
                  value={attemptCount}
                  onChangeText={setAttemptCount}
                  keyboardType="numeric"
                  placeholder="e.g. 5"
                />
              </View>
            )}

            <TouchableOpacity style={styles.saveSettingsBtn} onPress={handleSaveSettings}>
              <Text style={styles.saveSettingsBtnText}>Save Rules</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {!collapsed && (
        <View style={styles.sectionBody}>
          {/* Render Subsections */}
          {section.subsections && section.subsections.length > 0 && (
            <View style={styles.subsectionsList}>
              {section.subsections.map((sub: any, subIdx: number) => (
                <SectionNode
                  key={sub.sectionId || subIdx}
                  section={sub}
                  depth={depth + 1}
                  path={[...path, subIdx]}
                  saving={saving}
                  onUpdateField={onUpdateField}
                  onAddQuestion={onAddQuestion}
                  onDeleteSection={onDeleteSection}
                  renderQuestion={renderQuestion}
                />
              ))}
            </View>
          )}

          {/* Render Questions */}
          <View style={styles.questionsList}>
            {section.questions && section.questions.length > 0 ? (
              section.questions.map((q: any, qIdx: number) => renderQuestion(q, path, qIdx))
            ) : (!section.subsections || section.subsections.length === 0) && (
              <View style={styles.emptySection}>
                <MaterialCommunityIcons name="file-document-outline" size={32} color={colors.textTertiary} />
                <Text style={styles.emptySectionText}>Empty {depth === 0 ? 'Section' : 'Subsection'}.</Text>
              </View>
            )}
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  sectionContainer: { marginBottom: 24 },
  sectionHeaderTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  sectionHeaderBottom: { flexDirection: 'row', alignItems: 'center', paddingLeft: 44, marginBottom: 8 },
  sectionHeaderLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  sectionIndicator: { width: 4, height: 24, backgroundColor: colors.primary, borderRadius: 2, marginRight: 12 },
  sectionTitle: { ...typography.h5, fontWeight: '800', color: colors.primaryDark },
  sectionTitleInput: { flex: 1, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.primary, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, ...typography.h5, fontWeight: '700', color: colors.primaryDark },
  addQBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#e3f2fd', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  addQBtnText: { color: colors.primary, fontSize: 12, fontWeight: '700', marginLeft: 4 },
  sectionBody: { paddingLeft: 8 },
  subsectionsList: { marginBottom: 16 },
  questionsList: { gap: 12 },
  emptySection: { padding: 24, backgroundColor: '#fff', borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed' },
  emptySectionText: { color: colors.textTertiary, marginTop: 12, fontWeight: '500' },
  
  descriptionContainer: { paddingLeft: 44, paddingRight: 16, marginTop: -8, marginBottom: 12 },
  descriptionText: { ...typography.body, color: colors.textSecondary, fontSize: 13, fontStyle: 'italic', lineHeight: 20 },
  descriptionInput: { flex: 1, backgroundColor: '#f9f9f9', borderWidth: 1, borderColor: '#e0e0e0', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, minHeight: 60, ...typography.body, fontSize: 13, textAlignVertical: 'top' },
  descActionBtn: { padding: 6, borderRadius: 16, backgroundColor: colors.primary, marginLeft: 8, alignSelf: 'flex-start' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalHandle: { width: 40, height: 4, backgroundColor: '#e0e0e0', borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
  modalTitle: { ...typography.h5, fontWeight: '800', color: colors.primaryDark, marginBottom: 16 },
  menuAction: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  menuActionText: { ...typography.body, fontWeight: '600', color: colors.textPrimary },
  
  ruleBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#e1f5fe', alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  ruleBadgeText: { color: '#0277bd', fontSize: 11, fontWeight: '700', marginLeft: 4 },
  ruleBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', backgroundColor: '#f0f4f8', borderWidth: 1, borderColor: '#e0e0e0', marginRight: 8, borderRadius: 8 },
  ruleBtnActive: { backgroundColor: '#e3f2fd', borderColor: colors.primary },
  ruleBtnText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  ruleBtnTextActive: { color: colors.primaryDark },
  ruleInput: { backgroundColor: '#f9f9f9', borderWidth: 1, borderColor: '#e0e0e0', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, ...typography.body },
  saveSettingsBtn: { backgroundColor: colors.primary, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  saveSettingsBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 }
});
