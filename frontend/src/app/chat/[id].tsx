// @ts-nocheck
import React, { useState, useEffect, useRef } from 'react';
import { 
  View, Text, StyleSheet, TextInput, TouchableOpacity, FlatList, 
  Platform, ActivityIndicator, Modal, Image, Alert 
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { io, Socket } from 'socket.io-client';
import * as SecureStore from 'expo-secure-store';
import * as DocumentPicker from 'expo-document-picker';
import * as Clipboard from 'expo-clipboard';
import { colors, typography, borderRadii } from '../../theme';
import api, { API_URL } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const formatLastSeen = (dateString?: string | string[]) => {
  if (!dateString) return 'Offline';
  const str = Array.isArray(dateString) ? dateString[0] : dateString;
  const date = new Date(str);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  
  if (diffMins < 1) return 'Last seen just now';
  if (diffMins < 60) return `Last seen ${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
  if (diffHours < 24) return `Last seen ${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
  
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.getDate() === yesterday.getDate() && date.getMonth() === yesterday.getMonth() && date.getFullYear() === yesterday.getFullYear()) {
    return `Last seen yesterday at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  
  return `Last seen ${date.toLocaleDateString()}`;
};

export default function ChatScreen() {
  const { id, name, isOnline, lastSeen, avatar, type } = useLocalSearchParams();
  const isGroup = type === 'group';
  const endpointBase = isGroup ? '/groups' : '/chats';
  const router = useRouter();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  
  const [messages, setMessages] = useState<any[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [fetchingMore, setFetchingMore] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  
  const socketRef = useRef<Socket | null>(null);
  const flatListRef = useRef<FlatList>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Presence and typing state
  const [partnerOnline, setPartnerOnline] = useState(isOnline === 'true');
  const [partnerLastSeen, setPartnerLastSeen] = useState<string | string[] | undefined>(lastSeen);
  const [isPartnerTyping, setIsPartnerTyping] = useState(false);

  const [group, setGroup] = useState<any>(null);

  // Modal State
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<any>(null);

  useEffect(() => {
    initializeSocket();

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [id]);

  useFocusEffect(
    React.useCallback(() => {
      fetchMessages(1);
      if (isGroup) {
        api.get(`/groups/${id}`).then(res => setGroup(res.data.data)).catch(console.error);
      }
    }, [id, isGroup])
  );

  const fetchMessages = async (pageNumber = 1) => {
    if (!hasMore && pageNumber !== 1) return;
    
    try {
      if (pageNumber > 1) setFetchingMore(true);
      const res = await api.get(`${endpointBase}/${id}/messages?page=${pageNumber}&limit=50`);
      const newMessages = res.data?.data || [];
      
      if (newMessages.length < 50) setHasMore(false);
      
      if (pageNumber === 1) setMessages(newMessages);
      else setMessages(prev => [...prev, ...newMessages]);
      
      setPage(pageNumber);

      if (pageNumber === 1 && newMessages.length > 0) {
        // Mark all as read using batch database update
        api.post(`${endpointBase}/${id}/read`, {}).then(() => {
          // Notify sender via socket if it's a personal chat
          if (!isGroup && socketRef.current) {
            const unreadIncoming = newMessages.filter((m: any) => m.sender !== (user?._id || user?.id) && m.status !== 'seen').map((m: any) => m.id);
            if (unreadIncoming.length > 0) {
              const senderId = newMessages.find((m: any) => m.sender !== (user?._id || user?.id))?.sender;
              if (senderId) {
                socketRef.current.emit('message_seen', { messageIds: unreadIncoming, chatId: id, senderId });
              }
            }
          }
        }).catch(console.error);
      }

    } catch (error) {
      console.error('Error fetching messages', error);
    } finally {
      setLoading(false);
      setFetchingMore(false);
    }
  };

  const initializeSocket = async () => {
    const token = await SecureStore.getItemAsync('token');
    const socketUrl = API_URL.replace('/api', '');
    
    socketRef.current = io(socketUrl, { auth: { token }, transports: ['websocket'] });

    socketRef.current.on('connect', () => socketRef.current?.emit('joinChat', id));

    socketRef.current.on('message_received', (data) => {
      if (data.chatId === id) {
        if (data.message?.sender === (user?._id || user?.id)) {
          setMessages(prev => {
            if (prev.some(m => m.id === data.message.id)) return prev;
            return [data.message, ...prev];
          });
        } else {
          fetchMessages(1);
        }
        flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
      }
    });

    socketRef.current.on('typing_start', (data) => {
      if (data.chatId === id && data.senderId !== (user?._id || user?.id)) setIsPartnerTyping(true);
    });

    socketRef.current.on('typing_stop', (data) => {
      if (data.chatId === id && data.senderId !== (user?._id || user?.id)) setIsPartnerTyping(false);
    });

    socketRef.current.on('user_online', () => setPartnerOnline(true));
    socketRef.current.on('user_offline', (data) => {
      setPartnerOnline(false);
      if (data.lastSeen) setPartnerLastSeen(data.lastSeen);
    });

    socketRef.current.on('message_delivered', (data) => {
      if (data.chatId === id) setMessages(prev => prev.map(msg => data.messageIds.includes(msg.id) ? { ...msg, status: 'delivered' } : msg));
    });

    socketRef.current.on('message_seen', (data) => {
      if (data.chatId === id) {
        if (data.messageIds && data.messageIds.length > 0) {
          setMessages(prev => prev.map(msg => data.messageIds.includes(msg.id) ? { ...msg, status: 'seen' } : msg));
        } else {
          setMessages(prev => prev.map(msg => (msg.status === 'sent' || msg.status === 'delivered') ? { ...msg, status: 'seen' } : msg));
        }
      }
    });

    socketRef.current.on('group_settings_updated', (data) => {
      if (data.groupId === id && isGroup) {
        setGroup(data.group);
      }
    });

    socketRef.current.on('message_deleted', (data) => {
      if (data.chatId === id) {
        setMessages(prev => {
          if (data.type === 'me') {
            return prev.filter(msg => msg.id !== data.messageId);
          } else {
            return prev.map(msg => 
              msg.id === data.messageId ? { ...msg, deletedForEveryone: true, message: 'This message was deleted' } : msg
            );
          }
        });
      }
    });
  };

  const handleTyping = (text: string) => {
    setInputMessage(text);
    if (!socketRef.current) return;
    socketRef.current.emit('typing_start', { chatId: id, receiverId: 'placeholder' });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socketRef.current?.emit('typing_stop', { chatId: id, receiverId: 'placeholder' });
    }, 1500);
  };

  const sendMessage = async () => {
    if (!inputMessage.trim()) return;

    const rawMessage = inputMessage.trim();
    setInputMessage('');
    
    socketRef.current?.emit('typing_stop', { chatId: id, receiverId: 'placeholder' });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    const tempId = Date.now().toString();
    setMessages(prev => [{
      _id: tempId, id: tempId,
      sender: user?._id || user?.id,
      message: rawMessage,
      status: 'sent',
      createdAt: new Date().toISOString(),
      messageType: 'text'
    }, ...prev]);

    flatListRef.current?.scrollToOffset({ offset: 0, animated: true });

    try {
      const res = await api.post(`${endpointBase}/${id}/messages`, { message: rawMessage });
      const savedMessage = res.data.data;
      
      socketRef.current?.emit('sendMessage', { chatId: id, receiverId: 'placeholder', rawMessage });
      
      setMessages(prev => {
        if (prev.some(msg => msg.id === savedMessage.id && msg.id !== tempId)) {
          return prev.map(msg => msg.id === savedMessage.id ? savedMessage : msg).filter(msg => msg.id !== tempId);
        }
        return prev.map(msg => msg.id === tempId ? savedMessage : msg);
      });
    } catch (error) {
      console.error('Failed to send message:', error);
      setMessages(prev => prev.filter(msg => msg.id !== tempId));
    }
  };

  const handleAttach = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: '*/*' });
      if (result.canceled) return;
      const file = result.assets[0];

      setUploadingFile(true);
      const formData = new FormData();
      formData.append('file', {
        uri: Platform.OS === 'ios' ? file.uri.replace('file://', '') : file.uri,
        name: file.name,
        type: file.mimeType || 'application/octet-stream'
      } as any);

      const tempId = Date.now().toString();
      setMessages(prev => [{
        _id: tempId, id: tempId,
        sender: user?._id || user?.id,
        message: '',
        status: 'sending',
        createdAt: new Date().toISOString(),
        messageType: file.mimeType?.startsWith('image/') ? 'image' : 'document',
        fileName: file.name,
        fileUrl: file.uri
      }, ...prev]);

      flatListRef.current?.scrollToOffset({ offset: 0, animated: true });

      const res = await api.post(`${endpointBase}/${id}/messages`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const savedMessage = res.data.data;
      
      socketRef.current?.emit('sendMessage', { chatId: id, receiverId: 'placeholder', rawMessage: '', fileData: savedMessage });
      setMessages(prev => {
        if (prev.some(msg => msg.id === savedMessage.id && msg.id !== tempId)) {
          return prev.map(msg => msg.id === savedMessage.id ? savedMessage : msg).filter(msg => msg.id !== tempId);
        }
        return prev.map(msg => msg.id === tempId ? savedMessage : msg);
      });
    } catch (err) {
      console.error('File upload failed', err);
      Alert.alert('Upload Failed', 'Could not upload the attachment.');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleCopy = async () => {
    if (selectedMessage && selectedMessage.messageType === 'text') {
      await Clipboard.setStringAsync(selectedMessage.message);
      Alert.alert('Success', 'Message copied');
    }
    setDeleteModalVisible(false);
    setSelectedMessage(null);
  };

  const handleDeleteMessage = async (type: 'me' | 'everyone') => {
    if (!selectedMessage) return;
    try {
      await api.delete(`${endpointBase}/${id}/messages/${selectedMessage.id}`, { data: { type } });
      
      setMessages(prev => prev.map(msg => {
        if (msg.id === selectedMessage.id) {
          if (type === 'everyone') {
            return { ...msg, deletedForEveryone: true, message: 'This message was deleted' };
          }
        }
        return msg;
      }).filter(msg => !(msg.id === selectedMessage.id && type === 'me')));

    } catch (error) {
      console.error('Failed to delete message', error);
    } finally {
      setDeleteModalVisible(false);
      setSelectedMessage(null);
    }
  };

  const renderMessage = ({ item }: { item: any }) => {
    if (item.isSystemMessage) {
      return (
        <View style={styles.systemMessageContainer}>
          <Text style={styles.systemMessageText}>{item.message}</Text>
        </View>
      );
    }

    const isMe = item.sender === (user?._id || user?.id);
    const isDeleted = item.deletedForEveryone;

    return (
      <TouchableOpacity 
        onLongPress={() => {
          setSelectedMessage(item);
          setDeleteModalVisible(true);
        }}
        activeOpacity={0.8}
        style={[styles.messageBubble, isMe ? styles.myMessage : styles.theirMessage, isDeleted && styles.deletedMessage]}
      >
        {isDeleted ? (
          <Text style={[styles.messageText, isMe && styles.myMessageText, styles.deletedText]}>This message was deleted</Text>
        ) : (
          <>
            {isGroup && !isMe && (
              <Text style={styles.groupSenderName}>{item.senderName || 'Unknown'}</Text>
            )}
            {item.messageType === 'image' && item.fileUrl ? (
              <Image source={{ uri: item.fileUrl }} style={styles.imageAttachment} resizeMode="cover" />
            ) : item.messageType !== 'text' ? (
              <View style={styles.documentAttachment}>
                <MaterialCommunityIcons name="file-document-outline" size={24} color={isMe ? '#fff' : colors.primary} />
                <Text style={[styles.messageText, isMe && styles.myMessageText, { marginLeft: 8, flexShrink: 1 }]} numberOfLines={1}>
                  {item.fileName || 'Attachment'}
                </Text>
              </View>
            ) : null}
            
            {item.message ? (
              <Text style={[styles.messageText, isMe && styles.myMessageText]}>
                {item.message}
              </Text>
            ) : null}
          </>
        )}

        <View style={styles.messageFooter}>
          <Text style={[styles.messageTime, isMe && styles.myMessageTime]}>
            {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
          {isMe && !isDeleted && (
            <MaterialCommunityIcons 
              name={item.status === 'seen' ? "check-all" : item.status === 'delivered' ? "check-all" : item.status === 'sent' ? "check" : "clock-outline"} 
              size={14} 
              color={item.status === 'seen' ? colors.lightSurface : "rgba(255,255,255,0.7)"} 
              style={{ marginLeft: 4 }}
            />
          )}
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const avatarInitial = (name && typeof name === 'string') ? name.charAt(0) : 'U';

  return (
    <SafeAreaView style={styles.container} edges={["bottom"]}>
      <View style={{ flex: 1 }}>
        <View style={[styles.header, { paddingTop: insets.top || 45 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity 
            style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }} 
            onPress={() => {
              if (isGroup) {
                router.push(`/groups/info/${id}`);
              }
            }}
            activeOpacity={isGroup ? 0.7 : 1}
          >
            <View style={styles.headerAvatar}>
              {avatar ? (
                <Image source={{ uri: avatar as string }} style={{ width: 40, height: 40, borderRadius: 20 }} />
              ) : (
                <Text style={styles.headerAvatarText}>{avatarInitial}</Text>
              )}
            </View>
            <View style={styles.headerInfo}>
              <Text style={styles.headerTitle} numberOfLines={1}>{name || 'Unknown User'}</Text>
              <Text style={[styles.headerSubtitle, !partnerOnline && styles.headerSubtitleOffline]}>
                {isPartnerTyping ? 'Typing...' : (partnerOnline ? 'Online' : formatLastSeen(partnerLastSeen))}
              </Text>
            </View>
          </TouchableOpacity>
        </View>

      <FlatList
        ref={flatListRef}
        data={messages}
        inverted={true}
        keyExtractor={(item) => item.id || item._id}
        renderItem={renderMessage}
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, padding: 15 }}
        keyboardShouldPersistTaps="handled"
        onEndReached={() => fetchMessages(page + 1)}
        onEndReachedThreshold={0.5}
        ListFooterComponent={fetchingMore ? <ActivityIndicator size="small" color={colors.primary} /> : null}
      />

      {(!isGroup || !group?.onlyAdminsCanMessage || group?.admins?.some((a: any) => a._id === (user?._id || user?.id)) || group?.owner?._id === (user?._id || user?.id)) ? (
      <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={10} style={[styles.inputContainer, { paddingBottom: insets.bottom > 0 ? insets.bottom : 10 }]}>
        <TouchableOpacity style={styles.attachBtn} onPress={handleAttach} disabled={uploadingFile}>
          {uploadingFile ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <MaterialCommunityIcons name="paperclip" size={24} color={colors.textSecondary} />
          )}
        </TouchableOpacity>
        <TextInput
          style={styles.input}
          placeholder="Message"
          value={inputMessage}
          onChangeText={handleTyping}
          multiline
        />
          <TouchableOpacity 
            style={[styles.sendBtn, !inputMessage.trim() && styles.sendBtnDisabled]} 
            onPress={sendMessage}
            disabled={!inputMessage.trim()}
          >
            <MaterialCommunityIcons name="send" size={20} color="#fff" />
          </TouchableOpacity>
      </KeyboardAvoidingView>
      ) : (
        <View style={[styles.inputContainer, { paddingBottom: insets.bottom > 0 ? insets.bottom : 10, justifyContent: 'center', backgroundColor: '#f0f0f0' }]}>
          <Text style={{ textAlign: 'center', color: colors.textSecondary, fontWeight: '600' }}>Only admins can send messages</Text>
        </View>
      )}
      </View>

      <Modal
        visible={deleteModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setDeleteModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Message Actions</Text>

            {selectedMessage && selectedMessage.messageType === 'text' && !selectedMessage.deletedForEveryone && (
              <>
                <TouchableOpacity style={styles.modalActionBtn} onPress={handleCopy}>
                  <MaterialCommunityIcons name="content-copy" size={20} color={colors.textPrimary} />
                  <Text style={styles.modalActionText}>Copy Message</Text>
                </TouchableOpacity>
                <View style={styles.modalDivider} />
              </>
            )}

            {selectedMessage?.sender === (user?._id || user?.id) ? (
              <>
                <TouchableOpacity style={styles.modalActionBtn} onPress={() => handleDeleteMessage('everyone')}>
                  <MaterialCommunityIcons name="delete-sweep" size={20} color="#d32f2f" />
                  <Text style={[styles.modalActionText, { color: '#d32f2f' }]}>Delete for everyone</Text>
                </TouchableOpacity>
                <View style={styles.modalDivider} />
                <TouchableOpacity style={styles.modalActionBtn} onPress={() => handleDeleteMessage('me')}>
                  <MaterialCommunityIcons name="delete" size={20} color={colors.textPrimary} />
                  <Text style={styles.modalActionText}>Delete for me</Text>
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity style={styles.modalActionBtn} onPress={() => handleDeleteMessage('me')}>
                <MaterialCommunityIcons name="delete" size={20} color="#d32f2f" />
                <Text style={[styles.modalActionText, { color: '#d32f2f' }]}>Delete for me</Text>
              </TouchableOpacity>
            )}

            <View style={styles.modalDivider} />
            <TouchableOpacity style={[styles.modalActionBtn, { justifyContent: 'center' }]} onPress={() => setDeleteModalVisible(false)}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 15, backgroundColor: '#ffffff', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, elevation: 3, zIndex: 10 },
  backBtn: { marginRight: 10 },
  headerAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  headerAvatarText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  headerInfo: { flex: 1, justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  headerSubtitle: { fontSize: 12, color: colors.success, marginTop: 2, fontWeight: '500' },
  headerSubtitleOffline: { color: colors.textSecondary },
  messageList: { padding: 15 },
  messageBubble: { maxWidth: '75%', paddingHorizontal: 14, paddingTop: 10, paddingBottom: 8, borderRadius: 18, marginBottom: 8, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, elevation: 1 },
  myMessage: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  theirMessage: { alignSelf: 'flex-start', backgroundColor: '#ffffff', borderBottomLeftRadius: 4 },
  deletedMessage: { backgroundColor: 'rgba(0,0,0,0.05)', opacity: 0.8 },
  messageText: { fontSize: 15, color: '#111', lineHeight: 22 },
  myMessageText: { color: '#ffffff' },
  deletedText: { fontStyle: 'italic', color: '#888' },
  imageAttachment: { width: 220, height: 220, borderRadius: 8, marginBottom: 6 },
  documentAttachment: { flexDirection: 'row', alignItems: 'center', marginBottom: 6, backgroundColor: 'rgba(0,0,0,0.05)', padding: 8, borderRadius: 8 },
  messageFooter: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', marginTop: 4 },
  messageTime: { fontSize: 10, color: '#999', fontWeight: '500' },
  myMessageTime: { color: 'rgba(255,255,255,0.7)' },
  inputContainer: { flexDirection: 'row', alignItems: 'flex-end', padding: 8, paddingHorizontal: 12, backgroundColor: '#f4f6f8', borderTopWidth: 1, borderTopColor: colors.border },
  attachBtn: { padding: 10, paddingBottom: 12 },
  input: { flex: 1, backgroundColor: '#ffffff', borderRadius: 24, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 12, maxHeight: 100, minHeight: 44, fontSize: 15, marginBottom: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, elevation: 1 },
  sendBtn: { backgroundColor: colors.primary, width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginLeft: 8, marginBottom: 4, shadowColor: colors.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, elevation: 3 },
  sendBtnDisabled: { backgroundColor: '#999' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContainer: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 40 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: colors.textPrimary, marginBottom: 20 },
  modalActionBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  modalActionText: { fontSize: 16, fontWeight: '600', marginLeft: 12, color: colors.textPrimary },
  modalHint: { fontSize: 12, color: colors.textSecondary, marginLeft: 32, marginBottom: 8 },
  modalDivider: { height: 1, backgroundColor: colors.border, marginVertical: 8 },
  modalCancelText: { fontSize: 16, fontWeight: '700', color: colors.primary, textAlign: 'center' },
  groupSenderName: { fontSize: 12, fontWeight: '700', color: colors.primaryDark, marginBottom: 4 },
  systemMessageContainer: { alignSelf: 'center', backgroundColor: '#e0e0e0', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 16, marginVertical: 8 },
  systemMessageText: { fontSize: 12, color: '#555', fontStyle: 'italic', textAlign: 'center' }
});
