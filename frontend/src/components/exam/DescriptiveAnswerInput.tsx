import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Image, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, typography, borderRadii, shadows } from '../../theme';

interface Attachment {
  uri: string;
  name: string;
  type: 'image' | 'document';
}

interface Props {
  questionId: string;
  attemptId: string;
  initialAttachments?: any[];
  onSave: (text: string, attachments: any[], hasContent: boolean) => void;
  onChangeStatus?: (status: string) => void;
  forceSaveCounter?: number;
  supportsImage?: boolean;
}

type Block = { id: string; type: 'text'; content: string } | { id: string; type: 'image'; uri: string; name: string };

export default function DescriptiveAnswerInput({ questionId, attemptId, initialText = '', initialAttachments = [], onSave, onChangeStatus, forceSaveCounter = 0, supportsImage = true }: Props) {
  
  const [blocks, setBlocks] = useState<Block[]>(() => {
    let newBlocks: Block[] = [];
    if (initialText) {
        try {
            const parsed = JSON.parse(initialText);
            if (Array.isArray(parsed)) {
                parsed.forEach((b: any, i) => {
                    if (b.type === 'text') {
                        newBlocks.push({ id: Date.now().toString() + '_' + i, type: 'text', content: b.text || '' });
                    } else if (b.type === 'image') {
                        const name = b.name || `image_${i}.jpg`;
                        const foundImg = initialAttachments.find(a => a.name === name) || initialAttachments.find(a => a.uri === b.url);
                        newBlocks.push({ id: Date.now().toString() + '_' + i, type: 'image', uri: b.url || (foundImg ? foundImg.uri : ''), name });
                    }
                });
            } else {
                throw new Error("Not an array");
            }
        } catch (e) {
            const parts = initialText.split(/(\n?\[IMAGE:.*?\]\n?)/g);
            parts.forEach((part, i) => {
                const trimmed = part.trim();
                if (trimmed.startsWith('[IMAGE:') && trimmed.endsWith(']')) {
                    const name = trimmed.substring(7, trimmed.length - 1).trim();
                    const foundImg = initialAttachments.find(a => a.name === name);
                    if (foundImg) {
                        newBlocks.push({ id: Date.now().toString() + i, type: 'image', uri: foundImg.uri, name: foundImg.name });
                    } else {
                        newBlocks.push({ id: Date.now().toString() + i, type: 'text', content: part }); 
                    }
                } else if (part) {
                    newBlocks.push({ id: Date.now().toString() + i, type: 'text', content: part });
                }
            });
        }
    }

    const unmappedImages = initialAttachments.filter(a => a.type === 'image' && !newBlocks.find(b => b.type === 'image' && b.name === a.name));
    unmappedImages.forEach((img, i) => {
        newBlocks.push({ id: 'unmapped_' + i, type: 'image', uri: img.uri, name: img.name });
    });

    if (newBlocks.length === 0 || newBlocks[newBlocks.length - 1].type !== 'text') {
        newBlocks.push({ id: 'end_block_' + Date.now(), type: 'text', content: '' });
    }

    return newBlocks;
  });

  const [documents, setDocuments] = useState<Attachment[]>(() => initialAttachments.filter(a => a.type === 'document'));
  const [isSaving, setIsSaving] = useState(false);
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);

  const CACHE_KEY = `@draft_${attemptId}_${questionId}`;
  const onSaveRef = useRef(onSave);
  const inputRefs = useRef<{ [key: string]: TextInput | null }>({});
  const blockToFocusRef = useRef<string | null>(null);

  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  const latestBlocksRef = useRef(blocks);
  const latestDocsRef = useRef(documents);
  const isDirtyRef = useRef(false);

  useEffect(() => {
    latestBlocksRef.current = blocks;
    latestDocsRef.current = documents;
    isDirtyRef.current = true;
    
    if (onChangeStatus) {
      const hasContent = documents.length > 0 || blocks.some(b => (b.type === 'text' && b.content.trim().length > 0) || b.type === 'image');
      onChangeStatus(hasContent ? 'answered' : 'not_answered');
    }
  }, [blocks, documents, onChangeStatus]);

  useEffect(() => {
    if (blockToFocusRef.current && inputRefs.current[blockToFocusRef.current]) {
      inputRefs.current[blockToFocusRef.current]?.focus();
      blockToFocusRef.current = null;
    }
  }, [blocks]);

  useEffect(() => {
    if (forceSaveCounter > 0 && isDirtyRef.current) {
        saveData();
    }
  }, [forceSaveCounter]);

  useEffect(() => {
    return () => {
      if (isDirtyRef.current) {
        saveData();
      }
    };
  }, []);

  const saveData = () => {
      const finalBlocks = latestBlocksRef.current;
      const finalDocs = latestDocsRef.current;
      
      const structuredAnswer = finalBlocks.map(b => {
          if (b.type === 'text') {
              return { type: 'text', text: b.content };
          } else {
              return { type: 'image', url: (b as any).uri, name: (b as any).name };
          }
      });
      const compiledText = JSON.stringify(structuredAnswer);
      const hasContent = finalDocs.length > 0 || finalBlocks.some(b => (b.type === 'text' && b.content.trim().length > 0) || b.type === 'image');
      
      const imageAtts = finalBlocks.filter(b => b.type === 'image').map(b => ({ uri: (b as any).uri, name: (b as any).name, type: 'image' }));
      onSaveRef.current(compiledText, [...imageAtts, ...finalDocs], hasContent);
  };

  // Debounced Save
  useEffect(() => {
    const timer = setTimeout(async () => {
      setIsSaving(true);
      try {
        const structuredAnswer = blocks.map(b => {
            if (b.type === 'text') {
                return { type: 'text', text: b.content };
            } else {
                return { type: 'image', url: (b as any).uri, name: (b as any).name };
            }
        });
        const compiledText = JSON.stringify(structuredAnswer);
        const imageAtts = blocks.filter(b => b.type === 'image').map(b => ({ uri: (b as any).uri, name: (b as any).name, type: 'image' }));
        const hasContent = documents.length > 0 || blocks.some(b => (b.type === 'text' && b.content.trim().length > 0) || b.type === 'image');
        
        await AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ draftText: compiledText, draftAttachments: [...imageAtts, ...documents] }));
        onSave(compiledText, [...imageAtts, ...documents], hasContent);
      } catch (err) {
        console.log('Autosave error', err);
      } finally {
        setIsSaving(false);
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [blocks, documents]);

  const normalizeBlocks = (currentBlocks: Block[], focusAfterImage: boolean = false) => {
    let newBlocks = [...currentBlocks];
    
    // Ensure the last block is text
    if (newBlocks.length === 0 || newBlocks[newBlocks.length - 1].type !== 'text') {
        newBlocks.push({ id: Date.now().toString() + '_tail', type: 'text', content: '' });
    }

    // Remove every other empty text block except the last one
    const lastBlockId = newBlocks[newBlocks.length - 1].id;
    newBlocks = newBlocks.filter(b => {
        if (b.type === 'text' && b.content.trim() === '' && b.id !== lastBlockId) {
            return false;
        }
        return true;
    });

    if (focusAfterImage) {
        blockToFocusRef.current = newBlocks[newBlocks.length - 1].id;
    }

    return newBlocks;
  };

  const pickImage = async () => {
    if (!supportsImage) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
      allowsMultipleSelection: true,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      setBlocks(prev => {
        let newBlocks = [...prev];
        let insertIndex = newBlocks.length;
        
        if (focusedBlockId) {
            const idx = newBlocks.findIndex(b => b.id === focusedBlockId);
            if (idx !== -1) insertIndex = idx + 1;
        }

        const imageBlocks: Block[] = result.assets.map((asset, i) => ({ 
            id: Date.now().toString() + '_img_' + i, 
            type: 'image', 
            uri: asset.uri, 
            name: asset.fileName || `image_${Date.now()}_${i}.jpg` 
        }));
        
        newBlocks.splice(insertIndex, 0, ...imageBlocks);
        
        return normalizeBlocks(newBlocks, true);
      });
    }
  };

  const pickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/*'],
        copyToCacheDirectory: true,
        multiple: true
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const newImages: any[] = [];
        const newDocs: Attachment[] = [];

        result.assets.forEach(asset => {
            const isImage = asset.mimeType?.startsWith('image/') || asset.name.match(/\.(jpeg|jpg|png)$/i);
            if (isImage) {
                newImages.push(asset);
            } else {
                newDocs.push({ uri: asset.uri, name: asset.name, type: 'document' });
            }
        });

        if (newDocs.length > 0) {
            setDocuments(prev => [...prev, ...newDocs]);
        }

        if (newImages.length > 0) {
            setBlocks(prev => {
                let newBlocks = [...prev];
                let insertIndex = newBlocks.length;
                if (focusedBlockId) {
                    const idx = newBlocks.findIndex(b => b.id === focusedBlockId);
                    if (idx !== -1) insertIndex = idx + 1;
                }
                const imageBlocks: Block[] = newImages.map((asset, i) => ({ 
                    id: Date.now().toString() + '_docimg_' + i, 
                    type: 'image', 
                    uri: asset.uri, 
                    name: asset.name 
                }));
                newBlocks.splice(insertIndex, 0, ...imageBlocks);
                return normalizeBlocks(newBlocks, true);
            });
        }
      }
    } catch (err) {
      console.log('Document picking error', err);
    }
  };

  const removeBlock = (id: string) => {
    setBlocks(prev => {
        const filtered = prev.filter(b => b.id !== id);
        return normalizeBlocks(filtered, false);
    });
  };

  const removeDocument = (index: number) => {
    setDocuments(prev => prev.filter((_, i) => i !== index));
  };

  const updateTextBlock = (id: string, newText: string) => {
    setBlocks(prev => prev.map(b => b.id === id && b.type === 'text' ? { ...b, content: newText } : b));
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Your Answer</Text>
        {isSaving && <Text style={styles.savingText}>Saving...</Text>}
      </View>
      
      <View style={styles.editorArea}>
        {blocks.map((block, idx) => {
          if (block.type === 'image') {
            return (
              <View key={block.id} style={styles.imageCard}>
                <Image source={{ uri: block.uri }} style={styles.imagePreview} resizeMode="contain" />
                <View style={styles.imageToolbar}>
                   <TouchableOpacity style={styles.imageActionBtn} onPress={() => removeBlock(block.id)}>
                     <MaterialCommunityIcons name="trash-can-outline" size={18} color={colors.error} />
                     <Text style={[styles.imageActionText, { color: colors.error }]}>Remove</Text>
                   </TouchableOpacity>
                </View>
              </View>
            );
          } else {
            const isFirst = idx === 0;
            const placeholder = isFirst ? "Type your descriptive answer here..." : "Continue writing...";
            
            return (
              <TextInput
                key={block.id}
                ref={(ref) => { inputRefs.current[block.id] = ref; }}
                style={styles.textInputBlock}
                multiline
                placeholder={placeholder}
                placeholderTextColor={colors.textSecondary}
                value={block.content}
                onChangeText={(txt) => updateTextBlock(block.id, txt)}
                onFocus={() => setFocusedBlockId(block.id)}
                textAlignVertical="top"
                scrollEnabled={false}
              />
            );
          }
        })}
      </View>

      <View style={styles.attachmentBar}>
        {supportsImage && (
          <TouchableOpacity style={styles.attachBtn} onPress={pickImage}>
            <MaterialCommunityIcons name="image-plus" size={20} color={'#4f46e5'} />
            <Text style={styles.attachBtnText}>Add Image</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.attachBtn} onPress={pickDocument}>
          <MaterialCommunityIcons name="file-document-plus-outline" size={20} color={'#4f46e5'} />
          <Text style={styles.attachBtnText}>Add Document</Text>
        </TouchableOpacity>
      </View>

      {documents.length > 0 && (
        <View style={styles.attachmentsList}>
          {documents.map((doc, idx) => (
            <View key={idx} style={styles.attachmentChip}>
              <MaterialCommunityIcons name="file-document-outline" size={20} color={'#4f46e5'} style={styles.docIcon} />
              <Text style={styles.attachmentName} numberOfLines={1}>{doc.name}</Text>
              <TouchableOpacity onPress={() => removeDocument(idx)}>
                <MaterialCommunityIcons name="close-circle" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadii.m,
    overflow: 'hidden',
    marginBottom: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: '#f8f9fc',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: {
    ...typography.body,
    fontWeight: '700',
    color: '#1e1b4b',
  },
  savingText: {
    ...typography.caption,
    color: colors.success,
    fontSize: 10,
  },
  editorArea: {
    padding: 16,
    minHeight: 150,
  },
  textInputBlock: {
    ...typography.body,
    color: colors.textPrimary,
    minHeight: 40,
    padding: 0,
    margin: 0,
    marginBottom: 8,
    lineHeight: 24,
  },
  imageCard: {
    width: '100%',
    marginBottom: 16,
    backgroundColor: '#f8f9fc',
    borderRadius: borderRadii.s,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  imagePreview: {
    width: '100%',
    height: 200,
    backgroundColor: '#e2e8f0',
  },
  imageToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    padding: 8,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  imageActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  imageActionText: {
    ...typography.caption,
    marginLeft: 4,
    fontWeight: '600',
  },
  attachmentBar: {
    flexDirection: 'row',
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: '#f8f9fc',
  },
  attachBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
  },
  attachBtnText: {
    ...typography.body,
    color: '#4f46e5',
    marginLeft: 6,
    fontWeight: '700',
  },
  attachmentsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  attachmentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fc',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  docIcon: {
    marginRight: 6,
  },
  attachmentName: {
    ...typography.caption,
    maxWidth: 150,
    marginRight: 8,
  },
});
