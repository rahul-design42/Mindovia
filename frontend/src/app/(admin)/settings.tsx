// @ts-nocheck
import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, TextInput, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, typography, borderRadii, shadows } from '../../theme';

export default function AdminSettingsScreen() {
  const router = useRouter();

  // Mock State for Settings
  const [appName, setAppName] = useState('Mindovia');
  const [supportEmail, setSupportEmail] = useState('support@mindovia.in');
  
  const [pushEnabled, setPushEnabled] = useState(true);
  const [emailEnabled, setEmailEnabled] = useState(true);
  
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [require2FA, setRequire2FA] = useState(false);

  const [paymentGateway, setPaymentGateway] = useState('razorpay');
  const [apiKey, setApiKey] = useState('rzp_live_xxxxxxxxxxx');

  const handleSave = () => {
    Alert.alert('Settings Saved', 'Application preferences have been updated successfully.');
  };

  const renderSectionHeader = (icon: string, title: string) => (
    <View style={styles.sectionHeader}>
      <MaterialCommunityIcons name={icon as any} size={20} color={colors.primaryDark} />
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>System Settings</Text>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{flex: 1}}>
        <ScrollView style={styles.content} contentContainerStyle={{paddingBottom: 40}}>
          
          {/* General Information */}
          <View style={styles.sectionCard}>
            {renderSectionHeader('domain', 'Organization Profile')}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Application Name</Text>
              <TextInput style={styles.input} value={appName} onChangeText={setAppName} />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Support Email</Text>
              <TextInput style={styles.input} value={supportEmail} onChangeText={setSupportEmail} keyboardType="email-address" />
            </View>
          </View>

          {/* Security & Access */}
          <View style={styles.sectionCard}>
            {renderSectionHeader('shield-lock', 'Security & Access')}
            <View style={styles.switchRow}>
              <View style={styles.switchInfo}>
                <Text style={styles.switchLabel}>Maintenance Mode</Text>
                <Text style={styles.switchDesc}>Disables user login and displays maintenance screen.</Text>
              </View>
              <Switch value={maintenanceMode} onValueChange={setMaintenanceMode} trackColor={{ true: colors.error }} />
            </View>
            <View style={styles.divider} />
            <View style={styles.switchRow}>
              <View style={styles.switchInfo}>
                <Text style={styles.switchLabel}>Require 2FA for Admins</Text>
                <Text style={styles.switchDesc}>Mandatory two-factor authentication for dashboard access.</Text>
              </View>
              <Switch value={require2FA} onValueChange={setRequire2FA} trackColor={{ true: colors.primary }} />
            </View>
          </View>

          {/* Communications */}
          <View style={styles.sectionCard}>
            {renderSectionHeader('bell-ring', 'Notifications & Triggers')}
            <View style={styles.switchRow}>
              <View style={styles.switchInfo}>
                <Text style={styles.switchLabel}>Push Notifications</Text>
                <Text style={styles.switchDesc}>Allow sending global FCM push notifications.</Text>
              </View>
              <Switch value={pushEnabled} onValueChange={setPushEnabled} trackColor={{ true: colors.primary }} />
            </View>
            <View style={styles.divider} />
            <View style={styles.switchRow}>
              <View style={styles.switchInfo}>
                <Text style={styles.switchLabel}>Email Triggers</Text>
                <Text style={styles.switchDesc}>Send automated emails for test results and receipts.</Text>
              </View>
              <Switch value={emailEnabled} onValueChange={setEmailEnabled} trackColor={{ true: colors.primary }} />
            </View>
          </View>

          {/* Billing */}
          <View style={styles.sectionCard}>
            {renderSectionHeader('credit-card', 'Billing & Payments')}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Active Gateway</Text>
              <View style={styles.gatewayRow}>
                <TouchableOpacity 
                  style={[styles.gatewayBtn, paymentGateway === 'razorpay' && styles.gatewayBtnActive]}
                  onPress={() => setPaymentGateway('razorpay')}
                >
                  <Text style={[styles.gatewayBtnText, paymentGateway === 'razorpay' && styles.gatewayBtnTextActive]}>Razorpay</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.gatewayBtn, paymentGateway === 'stripe' && styles.gatewayBtnActive]}
                  onPress={() => setPaymentGateway('stripe')}
                >
                  <Text style={[styles.gatewayBtnText, paymentGateway === 'stripe' && styles.gatewayBtnTextActive]}>Stripe</Text>
                </TouchableOpacity>
              </View>
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>API Key (Live)</Text>
              <TextInput style={styles.input} value={apiKey} onChangeText={setApiKey} secureTextEntry={true} />
            </View>
          </View>

          <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
            <MaterialCommunityIcons name="content-save" size={20} color="#fff" />
            <Text style={styles.saveBtnText}>Save Configurations</Text>
          </TouchableOpacity>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 20, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { marginRight: 16 },
  headerTitle: { ...typography.h3, fontWeight: '800', color: colors.textPrimary },
  content: { flex: 1, padding: 20 },
  sectionCard: { backgroundColor: '#fff', borderRadius: borderRadii.l, padding: 20, marginBottom: 20, ...shadows.small },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16, borderBottomWidth: 1, borderBottomColor: '#f0f0f0', paddingBottom: 12 },
  sectionTitle: { ...typography.h5, fontWeight: '700', color: colors.primaryDark, marginLeft: 8 },
  inputGroup: { marginBottom: 16 },
  label: { ...typography.caption, fontWeight: '700', color: colors.textSecondary, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { backgroundColor: '#f8f9fa', borderWidth: 1, borderColor: colors.border, borderRadius: borderRadii.m, padding: 12, ...typography.body, color: colors.textPrimary },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  switchInfo: { flex: 1, marginRight: 16 },
  switchLabel: { ...typography.body, fontWeight: '700', color: colors.textPrimary, marginBottom: 4 },
  switchDesc: { ...typography.caption, color: colors.textSecondary },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 16 },
  gatewayRow: { flexDirection: 'row', borderWidth: 1, borderColor: colors.border, borderRadius: borderRadii.m, overflow: 'hidden' },
  gatewayBtn: { flex: 1, paddingVertical: 12, alignItems: 'center', backgroundColor: '#f8f9fa' },
  gatewayBtnActive: { backgroundColor: colors.primaryDark },
  gatewayBtnText: { ...typography.body, fontWeight: '600', color: colors.textSecondary },
  gatewayBtnTextActive: { color: '#fff' },
  saveBtn: { flexDirection: 'row', backgroundColor: colors.success, padding: 16, borderRadius: borderRadii.l, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  saveBtnText: { color: '#fff', fontWeight: '800', fontSize: 16, marginLeft: 8 }
});
