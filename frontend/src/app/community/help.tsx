import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography } from '../../theme';

export default function HelpScreen() {
  const router = useRouter();

  const handleEmailSupport = () => {
    Linking.openURL('mailto:support@mindovia.com?subject=Mindovia%20Support');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Help & Support</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <MaterialCommunityIcons name="lifebuoy" size={48} color={colors.primary} style={{ marginBottom: 16 }} />
          <Text style={styles.cardTitle}>How can we help you?</Text>
          <Text style={styles.cardDesc}>If you're experiencing any issues with the app, group chats, or need general assistance, our support team is ready to help.</Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={handleEmailSupport}>
            <MaterialCommunityIcons name="email-outline" size={20} color="#fff" style={{ marginRight: 8 }} />
            <Text style={styles.primaryBtnText}>Contact Support Team</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.faqSection}>
          <Text style={styles.faqHeader}>Frequently Asked Questions</Text>
          
          <View style={styles.faqItem}>
            <Text style={styles.faqQ}>How do I join a private group?</Text>
            <Text style={styles.faqA}>Private groups require the owner's approval. You can send a join request by clicking "Join Group" on their invite link, and you will be notified once accepted.</Text>
          </View>

          <View style={styles.faqItem}>
            <Text style={styles.faqQ}>How do I block someone?</Text>
            <Text style={styles.faqA}>Go to the chat with the person you want to block, open the options menu (three dots), and select "Block User". You will no longer receive messages from them.</Text>
          </View>
          
          <View style={styles.faqItem}>
            <Text style={styles.faqQ}>Can I recover a deleted chat?</Text>
            <Text style={styles.faqA}>No, deleting a chat is a permanent action to protect user privacy. Once deleted, the message history cannot be recovered.</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: '#fff' },
  backBtn: { padding: 4, marginRight: 12 },
  title: { ...typography.h3, color: colors.textPrimary },
  content: { padding: 20 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 24, alignItems: 'center', marginBottom: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  cardTitle: { fontSize: 20, fontWeight: '800', color: colors.primaryDark, marginBottom: 8 },
  cardDesc: { fontSize: 14, color: colors.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: 24 },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, paddingHorizontal: 24, paddingVertical: 14, borderRadius: 12 },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  faqSection: { backgroundColor: '#fff', borderRadius: 16, padding: 20 },
  faqHeader: { fontSize: 18, fontWeight: '800', color: colors.primaryDark, marginBottom: 16 },
  faqItem: { marginBottom: 16 },
  faqQ: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginBottom: 4 },
  faqA: { fontSize: 14, color: colors.textSecondary, lineHeight: 20 }
});
