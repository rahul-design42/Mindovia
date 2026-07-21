// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Dimensions, Platform, ScrollView, TouchableOpacity, Alert, Image } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { Country, State, City } from 'country-state-city';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import * as ImagePicker from 'expo-image-picker';

import { colors, typography, borderRadii } from '../../theme';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { CustomDropdown } from '../../components/common/CustomDropdown';
import { useAuth } from '../../context/AuthContext';
import { InstitutionForm, InstitutionData } from '../../components/InstitutionForm/InstitutionForm';
import api from '../../services/api';

const { width, height } = Dimensions.get('window');

export default function SignupScreen() {
  const router = useRouter();
  
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [role, setRole] = useState<'Student' | 'Teacher' | 'Institution Admin'>('Student');
  const [instData, setInstData] = useState<InstitutionData>({
    name: '', type: 'Academy', description: '', logo: null, banner: null, 
    email: '', phoneCode: '', phone: '', website: '', country: '', state: '', city: '', address: '', postalCode: ''
  });
  
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [usernameError, setUsernameError] = useState('');

  const { signIn } = useAuth();
  const [loading, setLoading] = useState(false);
  const [alertConfig, setAlertConfig] = useState<{ type: 'error' | 'success', message: string } | null>(null);



  useEffect(() => {
    const checkUsername = async () => {
      if (!username) {
        setUsernameAvailable(null);
        setUsernameError('');
        return;
      }
      if (!/^[a-z0-9_]{3,30}$/.test(username)) {
        setUsernameAvailable(false);
        setUsernameError('Invalid format (3-30 chars, lowercase, numbers, underscores only)');
        return;
      }
      setCheckingUsername(true);
      try {
        const res = await api.get(`/users/check-username?username=${username}`);
        if (res.data.data.available) {
          setUsernameAvailable(true);
          setUsernameError('');
        } else {
          setUsernameAvailable(false);
          setUsernameError(res.data.message || 'Username already taken');
        }
      } catch (e: any) {
        setUsernameAvailable(false);
        setUsernameError('Error checking username');
      } finally {
        setCheckingUsername(false);
      }
    };
    const timer = setTimeout(checkUsername, 600);
    return () => clearTimeout(timer);
  }, [username]);







  const handleSignup = async () => {
    setAlertConfig(null);
    if (!displayName || !username || !email || !password || !confirmPassword) {
      setAlertConfig({ type: 'error', message: 'Please fill in all required fields' });
      return;
    }
    if (password !== confirmPassword) {
      setAlertConfig({ type: 'error', message: 'Passwords do not match' });
      return;
    }
    if (usernameAvailable === false) {
      setAlertConfig({ type: 'error', message: 'Please choose a valid and available username' });
      return;
    }
    if (role === 'Institution Admin') {
      if (!instData.name.trim()) {
        setAlertConfig({ type: 'error', message: 'Please enter the name of your institution' });
        return;
      }
      if (!instData.email.trim() || !instData.phoneCode.trim() || !instData.phone.trim()) {
        setAlertConfig({ type: 'error', message: 'Official Email, Phone Code, and Phone are required' });
        return;
      }
      if (!instData.country.trim() || !instData.state.trim() || !instData.city.trim()) {
        setAlertConfig({ type: 'error', message: 'Country, State, and City are required for institutions' });
        return;
      }
      if (!instData.address.trim() || !instData.postalCode.trim()) {
        setAlertConfig({ type: 'error', message: 'Complete Address and Postal Code are required' });
        return;
      }
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('displayName', displayName);
      formData.append('username', username);
      formData.append('email', email);
      formData.append('password', password);
      formData.append('role', role);
      
      if (role === 'Institution Admin') {
        const fullNumber = `${instData.phoneCode}${instData.phone}`;
        const phoneNumberObj = parsePhoneNumberFromString(fullNumber, (instData.country || undefined) as any);
        const phoneDigits = instData.phone.replace(/[^0-9]/g, '');
        
        if (!instData.phoneCode || !phoneNumberObj || !phoneNumberObj.isValid() || phoneDigits.length !== 10) {
          setAlertConfig({ type: 'error', message: 'Please enter a valid Country Code and a 10-digit Phone Number' });
          setLoading(false);
          return;
        }

        formData.append('institutionName', instData.name);
        formData.append('institutionType', instData.type);
        formData.append('description', instData.description);
        formData.append('officialEmail', instData.email);
        formData.append('officialPhone', `${instData.phoneCode} ${instData.phone}`);
        formData.append('website', instData.website);
        formData.append('country', instData.country);
        formData.append('state', instData.state);
        formData.append('city', instData.city);
        formData.append('address', instData.address);
        formData.append('postalCode', instData.postalCode);
        
        if (instData.logo) {
          const ext = instData.logo.uri.split('.').pop() || 'jpeg';
          formData.append('logo', {
            uri: Platform.OS === 'ios' ? instData.logo.uri.replace('file://', '') : instData.logo.uri,
            name: `logo.${ext}`,
            type: `image/${ext}`
          } as any);
        }
        if (instData.banner) {
          const ext = instData.banner.uri.split('.').pop() || 'jpeg';
          formData.append('banner', {
            uri: Platform.OS === 'ios' ? instData.banner.uri.replace('file://', '') : instData.banner.uri,
            name: `banner.${ext}`,
            type: `image/${ext}`
          } as any);
        }
      }

      const response = await api.post('/auth/register', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const { user, token } = response.data.data;
      await signIn(user, token);
      
      setAlertConfig({ type: 'success', message: 'Account created successfully!' });
      
      setTimeout(() => {
        router.replace('/(tabs)');
      }, 500);
    } catch (error: any) {
      setAlertConfig({ type: 'error', message: error.response?.data?.message || error.message || 'Signup failed' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAwareScrollView 
      style={styles.container} 
      contentContainerStyle={styles.scrollContent} 
      bounces={false}
      bottomOffset={20}
      nestedScrollEnabled={true}
      keyboardShouldPersistTaps="handled"
    >
        <View style={styles.topSection}>
          <View style={styles.bgCircle1} />
          <View style={styles.bgCircle2} />
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
              <MaterialCommunityIcons name="arrow-left" size={24} color="#ffffff" />
            </TouchableOpacity>
            <View style={styles.logoContainer}>
              <MaterialCommunityIcons name="star-outline" size={16} color="#fca311" />
              <Text style={styles.logoText}>Mindovia</Text>
            </View>
          </View>
          <Text style={styles.title}>Join the Academic Platform</Text>
        </View>

        <View style={styles.bottomSection}>
          <Text style={styles.sectionTitle}>
            Create Account
          </Text>
          
          {alertConfig && (
            <View style={[styles.alertContainer, alertConfig.type === 'error' ? styles.alertError : styles.alertSuccess]}>
              <MaterialCommunityIcons 
                name={alertConfig.type === 'error' ? 'alert-circle-outline' : 'check-circle-outline'} 
                size={20} 
                color={alertConfig.type === 'error' ? (colors.error || '#ef4444') : (colors.success || '#22c55e')} 
              />
              <Text style={[styles.alertText, alertConfig.type === 'error' ? styles.alertTextError : styles.alertTextSuccess]}>
                {alertConfig.message}
              </Text>
            </View>
          )}
          
          <View>
            <Input label="Display Name" placeholder="Enter your full name" leftIcon={<MaterialCommunityIcons name="account-outline" size={20} color={colors.textSecondary} />} value={displayName} onChangeText={setDisplayName} />
            <View style={styles.usernameContainer}>
              <Input label="Username" placeholder="e.g. john_doe" autoCapitalize="none" leftIcon={<MaterialCommunityIcons name="at" size={20} color={colors.textSecondary} />} value={username} onChangeText={(text) => setUsername(text.toLowerCase())} />
              {checkingUsername ? (
                <Text style={styles.validationText}>Checking...</Text>
              ) : usernameAvailable === true ? (
                <Text style={[styles.validationText, { color: colors.success }]}>✓ Username available</Text>
              ) : usernameAvailable === false ? (
                <Text style={[styles.validationText, { color: colors.error }]}>✗ {usernameError}</Text>
              ) : null}
            </View>
            <Input label="Email Address" placeholder="your@email.com" keyboardType="email-address" autoCapitalize="none" leftIcon={<MaterialCommunityIcons name="email-outline" size={20} color={colors.textSecondary} />} value={email} onChangeText={setEmail} />
            <Input label="Password" placeholder="Create a strong password" secureTextEntry leftIcon={<MaterialCommunityIcons name="lock-outline" size={20} color={colors.textSecondary} />} value={password} onChangeText={setPassword} />
            <Input label="Confirm Password" placeholder="Confirm your password" secureTextEntry leftIcon={<MaterialCommunityIcons name="lock-check-outline" size={20} color={colors.textSecondary} />} value={confirmPassword} onChangeText={setConfirmPassword} />
            
            <Text style={styles.inputLabel}>Who are you?</Text>
            <View style={styles.roleContainer}>
              {[
                { id: 'Student', icon: 'school-outline' },
                { id: 'Teacher', icon: 'human-male-board' },
                { id: 'Institution Admin', icon: 'domain' }
              ].map((r) => (
                <TouchableOpacity
                  key={r.id}
                  style={[styles.roleBtn, role === r.id && styles.roleBtnActive]}
                  onPress={() => setRole(r.id as any)}
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons 
                    name={r.icon as any} 
                    size={16} 
                    color={role === r.id ? '#fff' : colors.textSecondary} 
                    style={{ marginRight: 6 }} 
                  />
                  <Text style={[styles.roleBtnText, role === r.id && styles.roleBtnTextActive]}>
                    {r.id === 'Institution Admin' ? 'Institution Admin' : r.id}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {role === 'Institution Admin' && (
              <View style={{ marginTop: 8, marginBottom: 16 }}>
                <InstitutionForm data={instData} onChange={setInstData} />
              </View>
            )}
            
            <Button title={loading ? "Creating Account..." : "Create Account"} onPress={handleSignup} style={styles.primaryBtn} disabled={loading} />
          </View>

          <View style={styles.footerContainer}>
            <Text style={styles.footerText}>
              Already have an account?{' '}
              <Text style={styles.linkText} onPress={() => router.replace('/login')}>
                Log in
              </Text>
            </Text>
          </View>
        </View>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.primaryDark },
  scrollContent: { flexGrow: 1 },
  topSection: { paddingHorizontal: 24, paddingTop: 60, paddingBottom: 40, overflow: 'hidden' },
  bgCircle1: { position: 'absolute', top: -50, right: -50, width: 250, height: 250, borderRadius: 125, backgroundColor: 'rgba(2, 62, 138, 0.4)' },
  bgCircle2: { position: 'absolute', bottom: -20, right: 50, width: 100, height: 100, borderRadius: 50, backgroundColor: 'rgba(2, 62, 138, 0.3)' },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 32 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  logoContainer: { flexDirection: 'row', alignItems: 'center' },
  logoText: { ...typography.h4, color: '#ffffff', marginLeft: 8 },
  title: { ...typography.h2, color: '#ffffff', marginBottom: 8 },
  bottomSection: { backgroundColor: colors.background, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 24, paddingTop: 32, paddingBottom: 40, minHeight: height * 0.7 },
  sectionTitle: { ...typography.h3, color: colors.primaryDark, marginBottom: 24 },
  sectionSubTitle: { ...typography.h4, color: colors.primaryDark, marginTop: 16, marginBottom: 12 },
  inputLabel: { ...typography.caption, color: colors.textPrimary, marginBottom: 8, fontWeight: '600' },
  usernameContainer: { marginBottom: 8 },
  validationText: { ...typography.caption, color: colors.textSecondary, marginTop: -12, marginBottom: 16, marginLeft: 4 },
  primaryBtn: { marginTop: 16, marginBottom: 16 },
  footerContainer: { alignItems: 'center', marginTop: 16 },
  footerText: { ...typography.body, color: colors.textPrimary, marginBottom: 16 },
  linkText: { color: colors.activeState, fontWeight: '600' },
  roleContainer: { flexDirection: 'row', gap: 8, marginBottom: 16, flexWrap: 'wrap' },
  roleBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.border, borderRadius: 20, backgroundColor: '#fff' },
  roleBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  roleBtnText: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  roleBtnTextActive: { color: '#fff' },
  subRoleContainer: { flexDirection: 'row', gap: 8, marginTop: 4 },
  subRoleBtn: { paddingVertical: 6, paddingHorizontal: 16, borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: '#fff' },
  subRoleBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  subRoleBtnText: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  subRoleBtnTextActive: { color: '#fff' },
  alertContainer: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: borderRadii.m, marginBottom: 16 },
  alertError: { backgroundColor: 'rgba(239, 68, 68, 0.1)', borderWidth: 1, borderColor: 'rgba(239, 68, 68, 0.3)' },
  alertSuccess: { backgroundColor: 'rgba(34, 197, 94, 0.1)', borderWidth: 1, borderColor: 'rgba(34, 197, 94, 0.3)' },
  alertText: { ...typography.caption, marginLeft: 8, flex: 1 },
  alertTextError: { color: colors.error || '#ef4444' },
  alertTextSuccess: { color: colors.success || '#22c55e' },
  imagePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    borderRadius: borderRadii.m,
    backgroundColor: 'rgba(2, 62, 138, 0.05)',
    marginBottom: 16,
    justifyContent: 'center',
  },
  imagePickerText: {
    ...typography.body,
    color: colors.primary,
    marginLeft: 8,
    fontWeight: '600',
  },
  imagePickerBtnSelected: {
    borderColor: colors.success || '#22c55e',
    backgroundColor: 'rgba(34, 197, 94, 0.05)',
  },
  imagePickerTextSelected: {
    color: colors.success || '#22c55e',
  }
});
