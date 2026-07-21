// @ts-nocheck
import React, { useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, Alert, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii } from '../../theme';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import api from '../../services/api';

export default function InstitutionSetupWizard() {
  const router = useRouter();
  
  // Basic Details
  const [logo, setLogo] = useState('');
  const [description, setDescription] = useState('');
  
  // Location
  const [country, setCountry] = useState('');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  
  // Contact
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  
  const [loading, setLoading] = useState(false);

  const handleCompleteSetup = async () => {
    if (!country || !state || !city) {
      Alert.alert('Error', 'Please provide at least Country, State, and City.');
      return;
    }

    setLoading(true);
    try {
      await api.put('/institutions/setup', {
        logo,
        description,
        country,
        state,
        city,
        address,
        postalCode,
        email,
        phone,
        website
      });
      
      Alert.alert('Success', 'Institution setup complete!');
      router.replace('/(tabs)');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to setup institution');
    } finally {
      setLoading(false);
    }
  };

  const skipSetup = () => {
    router.replace('/(tabs)');
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scrollContent} bounces={false}>
        <View style={styles.topSection}>
          <View style={styles.bgCircle1} />
          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <MaterialCommunityIcons name="domain" size={24} color="#fca311" />
              <Text style={styles.logoText}>Institution Setup</Text>
            </View>
          </View>
          <Text style={styles.title}>Complete your Profile</Text>
          <Text style={styles.subtitle}>Help students and teachers find your institution by adding all your details.</Text>
        </View>

        <View style={styles.bottomSection}>
          
          <Text style={styles.sectionTitle}>Basic Details</Text>
          
          <Input 
            label="Logo URL (Optional)"
            placeholder="https://example.com/logo.png"
            leftIcon={<MaterialCommunityIcons name="image-outline" size={20} color={colors.textSecondary} />}
            value={logo}
            onChangeText={setLogo}
          />
          
          <Input 
            label="Description (Optional)"
            placeholder="e.g. One of the leading coaching institutes..."
            leftIcon={<MaterialCommunityIcons name="text" size={20} color={colors.textSecondary} />}
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
          />
          
          <Text style={styles.sectionTitle}>Location</Text>
          
          <Input 
            label="Country"
            placeholder="e.g. India"
            leftIcon={<MaterialCommunityIcons name="earth" size={20} color={colors.textSecondary} />}
            value={country}
            onChangeText={setCountry}
          />

          <Input 
            label="State"
            placeholder="e.g. Delhi"
            leftIcon={<MaterialCommunityIcons name="map-outline" size={20} color={colors.textSecondary} />}
            value={state}
            onChangeText={setState}
          />

          <Input 
            label="City"
            placeholder="e.g. New Delhi"
            leftIcon={<MaterialCommunityIcons name="city" size={20} color={colors.textSecondary} />}
            value={city}
            onChangeText={setCity}
          />

          <Input 
            label="Address (Optional)"
            placeholder="e.g. 123 Main Street"
            leftIcon={<MaterialCommunityIcons name="map-marker-outline" size={20} color={colors.textSecondary} />}
            value={address}
            onChangeText={setAddress}
          />

          <Input 
            label="Postal Code (Optional)"
            placeholder="e.g. 110001"
            leftIcon={<MaterialCommunityIcons name="postbox-outline" size={20} color={colors.textSecondary} />}
            value={postalCode}
            onChangeText={setPostalCode}
          />

          <Text style={styles.sectionTitle}>Contact Information</Text>

          <Input 
            label="Official Email (Optional)"
            placeholder="contact@institution.com"
            leftIcon={<MaterialCommunityIcons name="email-outline" size={20} color={colors.textSecondary} />}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <Input 
            label="Official Phone Number (Optional)"
            placeholder="+91 9876543210"
            leftIcon={<MaterialCommunityIcons name="phone-outline" size={20} color={colors.textSecondary} />}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />

          <Input 
            label="Website (Optional)"
            placeholder="https://institution.com"
            leftIcon={<MaterialCommunityIcons name="web" size={20} color={colors.textSecondary} />}
            value={website}
            onChangeText={setWebsite}
            autoCapitalize="none"
          />

          <Button 
            title={loading ? "Saving..." : "Complete Setup"} 
            onPress={handleCompleteSetup} 
            style={styles.primaryBtn} 
            disabled={loading}
          />

          <TouchableOpacity onPress={skipSetup} style={styles.skipBtn}>
            <Text style={styles.skipText}>Skip optional fields for now</Text>
          </TouchableOpacity>
          
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.primaryDark },
  scrollContent: { flexGrow: 1 },
  topSection: { paddingHorizontal: 24, paddingTop: 60, paddingBottom: 40, overflow: 'hidden' },
  bgCircle1: { position: 'absolute', top: -50, right: -50, width: 250, height: 250, borderRadius: 125, backgroundColor: 'rgba(2, 62, 138, 0.4)' },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  logoContainer: { flexDirection: 'row', alignItems: 'center' },
  logoText: { ...typography.h4, color: '#ffffff', marginLeft: 8 },
  title: { ...typography.h2, color: '#ffffff', marginBottom: 8 },
  subtitle: { ...typography.body, color: '#e0e0e0', lineHeight: 22 },
  bottomSection: { backgroundColor: colors.background, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 24, paddingTop: 32, paddingBottom: 40, flex: 1 },
  sectionTitle: { ...typography.h4, color: colors.primaryDark, marginTop: 16, marginBottom: 16 },
  primaryBtn: { marginTop: 24, marginBottom: 16 },
  skipBtn: { padding: 12, alignItems: 'center', marginBottom: 40 },
  skipText: { ...typography.body, color: colors.textSecondary, fontWeight: '600' }
});
