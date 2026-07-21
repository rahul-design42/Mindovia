import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Dimensions, Platform, TouchableOpacity, Alert } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii, shadows } from '../../theme';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

const { width, height } = Dimensions.get('window');

export default function LoginScreen() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const { signIn } = useAuth();
  const [loading, setLoading] = useState(false);
  const [alertConfig, setAlertConfig] = useState<{ type: 'error' | 'success', message: string } | null>(null);

  useEffect(() => {
    if (alertConfig) {
      const timer = setTimeout(() => setAlertConfig(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [alertConfig]);

  const handleLogin = async () => {
    setAlertConfig(null);
    if (!identifier || !password) {
      setAlertConfig({ type: 'error', message: 'Please enter email/username and password' });
      return;
    }
    setLoading(true);
    try {
      const response = await api.post('/auth/login', { identifier, password });
      const { user, token } = response.data.data;
      await signIn(user, token);
      
      setAlertConfig({ type: 'success', message: 'Login successful!' });
      setTimeout(() => {
        if (user.deletionStatus === 'Pending Deletion') {
          router.replace('/restore');
        } else {
          router.replace('/(tabs)');
        }
      }, 500);
    } catch (error: any) {
      setAlertConfig({ type: 'error', message: error.response?.data?.message || error.message || 'Login failed' });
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
    >
        <View style={styles.topSection}>
          <View style={styles.bgCircle1} />
          <View style={styles.bgCircle2} />
          <View style={styles.bgCircle3} />
          
          <View style={styles.iconContainer}>
             <MaterialCommunityIcons name="star-outline" size={24} color="#fca311" />
             <MaterialCommunityIcons name="book-open-outline" size={32} color="#ffffff" style={styles.bookIcon} />
          </View>
          
          <Text style={styles.title}>Mindovia</Text>
          <Text style={styles.subtitle}>PREP · COMPETITIVE EXAMS</Text>
        </View>

        <View style={styles.bottomSection}>
          <Text style={styles.welcomeText}>Welcome back</Text>
          <Text style={styles.instructionText}>Continue your exam preparation journey</Text>
          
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
          
          <Input 
            label="Email or Username"
            placeholder="Enter your email or username"
            keyboardType="email-address"
            autoCapitalize="none"
            leftIcon={<MaterialCommunityIcons name="account-outline" size={20} color={colors.textSecondary} />}
            value={identifier}
            onChangeText={setIdentifier}
          />
          
          <Input 
            label="Password"
            placeholder="Enter your password"
            secureTextEntry
            leftIcon={<MaterialCommunityIcons name="lock-outline" size={20} color={colors.textSecondary} />}
            value={password}
            onChangeText={setPassword}
          />
          
          <Button 
            title={loading ? "Logging in..." : "Login"} 
            onPress={handleLogin} 
            style={styles.primaryBtn} 
            disabled={loading}
          />
          

          
          <View style={styles.footerContainer}>
            <Text style={styles.footerText}>
              Don't have an account?{' '}
              <Text style={styles.linkText} onPress={() => router.push('/signup')}>
                Sign up free
              </Text>
            </Text>
            <Text style={styles.termsText}>
              By continuing, you agree to our Terms of Service and Privacy Policy
            </Text>
          </View>
        </View>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.primaryDark,
  },
  scrollContent: {
    flexGrow: 1,
  },
  topSection: {
    height: height * 0.35,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 40,
    overflow: 'hidden',
  },
  bgCircle1: {
    position: 'absolute',
    top: -50,
    left: -50,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(2, 62, 138, 0.4)',
  },
  bgCircle2: {
    position: 'absolute',
    top: 40,
    right: -30,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(2, 62, 138, 0.3)',
  },
  bgCircle3: {
    position: 'absolute',
    bottom: -20,
    right: 50,
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(2, 62, 138, 0.5)',
  },
  iconContainer: {
    width: 80,
    height: 80,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: borderRadii.l,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    marginBottom: 16,
  },
  bookIcon: {
    marginTop: -4,
  },
  title: {
    ...typography.h2,
    color: '#ffffff',
  },
  subtitle: {
    ...typography.caption,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
    letterSpacing: 1.5,
  },
  bottomSection: {
    flex: 1,
    backgroundColor: colors.background,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 40,
  },
  welcomeText: {
    ...typography.h2,
    color: colors.primaryDark,
    marginBottom: 8,
  },
  instructionText: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: 24,
  },
  countryCode: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  countryCodeText: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  divider: {
    width: 1,
    height: 24,
    backgroundColor: colors.border,
    marginHorizontal: 12,
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: colors.ultraLightBackground,
    padding: 16,
    borderRadius: borderRadii.m,
    marginBottom: 24,
    alignItems: 'flex-start',
  },
  infoText: {
    flex: 1,
    ...typography.caption,
    color: colors.activeState,
    marginLeft: 8,
    lineHeight: 18,
  },
  primaryBtn: {
    marginBottom: 24,
  },
  orContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  orText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginHorizontal: 16,
  },
  socialBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: borderRadii.l,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
  },
  socialBtnText: {
    flex: 1,
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '500',
    textAlign: 'center',
    marginRight: 24,
  },
  footerContainer: {
    marginTop: 'auto',
    alignItems: 'center',
    paddingTop: 24,
  },
  footerText: {
    ...typography.body,
    color: colors.textPrimary,
    marginBottom: 16,
  },
  linkText: {
    color: colors.activeState,
    fontWeight: '600',
  },
  termsText: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  alertContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: borderRadii.m,
    marginBottom: 16,
  },
  alertError: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  alertSuccess: {
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.3)',
  },
  alertText: {
    ...typography.caption,
    marginLeft: 8,
    flex: 1,
  },
  alertTextError: {
    color: colors.error || '#ef4444',
  },
  alertTextSuccess: {
    color: colors.success || '#22c55e',
  },
});
