import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Country, State, City } from 'country-state-city';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import * as ImagePicker from 'expo-image-picker';
import { colors, typography, borderRadii } from '../../theme';
import { Input } from '../common/Input';
import { CustomDropdown } from '../common/CustomDropdown';

export interface InstitutionData {
  name: string;
  type: string;
  description: string;
  logo: ImagePicker.ImagePickerAsset | null;
  banner: ImagePicker.ImagePickerAsset | null;
  email: string;
  phoneCode: string;
  phone: string;
  website: string;
  country: string;
  state: string;
  city: string;
  address: string;
  postalCode: string;
}

interface InstitutionFormProps {
  data: InstitutionData;
  onChange: (data: InstitutionData) => void;
}

export const InstitutionForm: React.FC<InstitutionFormProps> = ({ data, onChange }) => {
  const updateField = (key: keyof InstitutionData, value: any) => {
    onChange({ ...data, [key]: value });
  };

  useEffect(() => {
    if (data.country) {
      const countryData = Country.getCountryByCode(data.country);
      if (countryData && `+${countryData.phonecode}` !== data.phoneCode) {
        updateField('phoneCode', `+${countryData.phonecode}`);
      }
    }
  }, [data.country]);

  const handlePhoneCodeInput = (val: string) => {
    let strictCleaned = val.replace(/[^0-9+]/g, '');
    if (strictCleaned && !strictCleaned.startsWith('+')) strictCleaned = '+' + strictCleaned;
    updateField('phoneCode', strictCleaned);
    
    const noPlus = strictCleaned.replace('+', '');
    const matchedCountry = Country.getAllCountries().find(c => c.phonecode === noPlus);
    if (matchedCountry && data.country !== matchedCountry.isoCode) {
      updateField('country', matchedCountry.isoCode);
    }
  };

  const handlePhoneInput = (val: string) => {
    let cleaned = val.replace(/[^0-9+\s]/g, '');
    let parsed = parsePhoneNumberFromString(cleaned, data.country ? (data.country as any) : undefined);
    
    if (!parsed || !parsed.isValid()) {
       const withPlus = cleaned.startsWith('+') ? cleaned : `+${cleaned.replace(/[^0-9]/g, '')}`;
       const parsedWithPlus = parsePhoneNumberFromString(withPlus);
       if (parsedWithPlus && parsedWithPlus.isValid()) {
         parsed = parsedWithPlus;
       }
    }
    
    if (parsed && parsed.isValid() && parsed.country) {
      const updates: any = {};
      let changed = false;
      if (data.country !== parsed.country) {
        updates.country = parsed.country;
        updates.phoneCode = `+${parsed.countryCallingCode}`;
        changed = true;
      }
      updates.phone = parsed.nationalNumber.substring(0, 10);
      onChange({ ...data, ...updates, phone: updates.phone });
    } else {
      if (!cleaned.includes('+')) {
        const digitsOnly = cleaned.replace(/[^0-9]/g, '');
        updateField('phone', digitsOnly.substring(0, 15));
      } else {
        updateField('phone', cleaned);
      }
    }
  };

  const pickImage = async (field: 'logo' | 'banner') => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });
    if (!result.canceled) {
      updateField(field, result.assets[0]);
    }
  };

  return (
    <View>
      <Input 
        label="Institution Name *" 
        placeholder="e.g. Acme Academy" 
        value={data.name} 
        onChangeText={(val) => updateField('name', val)} 
        leftIcon={<MaterialCommunityIcons name="domain" size={20} color={colors.textSecondary} />}
      />
      <Input 
        label="Institution Type" 
        placeholder="e.g. Academy, School, College" 
        value={data.type} 
        onChangeText={(val) => updateField('type', val)} 
        leftIcon={<MaterialCommunityIcons name="shape-outline" size={20} color={colors.textSecondary} />}
      />
      <Input 
        label="Short Description (Optional)" 
        placeholder="What is your institution about?" 
        value={data.description} 
        onChangeText={(val) => updateField('description', val)} 
        leftIcon={<MaterialCommunityIcons name="text" size={20} color={colors.textSecondary} />}
      />
      
      <Text style={styles.inputLabel}>Institution Logo</Text>
      <TouchableOpacity 
        style={[styles.imagePickerBtn, data.logo && styles.imagePickerBtnSelected]} 
        onPress={() => pickImage('logo')}
      >
        <MaterialCommunityIcons 
          name={data.logo ? "check-circle" : "camera-plus"} 
          size={24} 
          color={data.logo ? (colors.success || '#22c55e') : colors.primary} 
        />
        <Text style={[styles.imagePickerText, data.logo && styles.imagePickerTextSelected]}>
          {data.logo ? 'Logo Selected' : 'Upload Logo'}
        </Text>
      </TouchableOpacity>

      <Text style={styles.inputLabel}>Institution Banner</Text>
      <TouchableOpacity 
        style={[styles.imagePickerBtn, data.banner && styles.imagePickerBtnSelected]} 
        onPress={() => pickImage('banner')}
      >
        <MaterialCommunityIcons 
          name={data.banner ? "check-circle" : "image-plus"} 
          size={24} 
          color={data.banner ? (colors.success || '#22c55e') : colors.primary} 
        />
        <Text style={[styles.imagePickerText, data.banner && styles.imagePickerTextSelected]}>
          {data.banner ? 'Banner Selected' : 'Upload Banner'}
        </Text>
      </TouchableOpacity>

      <Text style={styles.sectionSubTitle}>Contact Information</Text>
      <Input 
        label="Official Email *" 
        placeholder="contact@institution.com" 
        value={data.email} 
        onChangeText={(val) => updateField('email', val)} 
        leftIcon={<MaterialCommunityIcons name="email-outline" size={20} color={colors.textSecondary} />}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <Text style={styles.inputLabel}>Official Phone Number *</Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Input 
            placeholder="+1" 
            value={data.phoneCode} 
            onChangeText={handlePhoneCodeInput}
            keyboardType="phone-pad"
            maxLength={6}
            leftIcon={
              data.phoneCode.length > 1 ? (
                <Text style={{ fontSize: 16 }}>
                  {Country.getAllCountries().find(c => c.phonecode === data.phoneCode.replace('+', ''))?.flag || '🌐'}
                </Text>
              ) : (
                <MaterialCommunityIcons name="earth" size={20} color={colors.textSecondary} />
              )
            }
          />
        </View>
        <View style={{ flex: 2, marginLeft: 12 }}>
          <Input 
            placeholder="234 567 890" 
            value={data.phone} 
            onChangeText={handlePhoneInput} 
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            importantForAutofill="yes"
          />
        </View>
      </View>
      <Input 
        label="Website (Optional)" 
        placeholder="https://institution.com" 
        value={data.website} 
        onChangeText={(val) => updateField('website', val)} 
        leftIcon={<MaterialCommunityIcons name="web" size={20} color={colors.textSecondary} />}
        autoCapitalize="none"
      />

      <Text style={styles.sectionSubTitle}>Location Information</Text>
      <CustomDropdown 
        label="Country *" 
        placeholder="Select Country" 
        items={Country.getAllCountries().map(c => ({ label: c.name, value: c.isoCode }))}
        selectedValue={data.country}
        onValueChange={(val) => onChange({ ...data, country: val, state: '', city: '' })}
        leftIcon={<MaterialCommunityIcons name="earth" size={20} color={colors.textSecondary} />}
      />

      <View style={{ opacity: data.country ? 1 : 0.5 }}>
        <CustomDropdown 
          label="State *" 
          placeholder={data.country ? "Select State" : "Select Country First"} 
          items={data.country ? State.getStatesOfCountry(data.country).map(s => ({ label: s.name, value: s.isoCode })) : []}
          selectedValue={data.state}
          onValueChange={(val) => onChange({ ...data, state: val, city: '' })}
          leftIcon={<MaterialCommunityIcons name="map-outline" size={20} color={colors.textSecondary} />}
        />
      </View>

      <View style={{ opacity: data.state ? 1 : 0.5 }}>
        <CustomDropdown 
          label="City *" 
          placeholder={data.state ? "Select City" : "Select State First"} 
          items={data.state ? City.getCitiesOfState(data.country, data.state).map(c => ({ label: c.name, value: c.name })) : []}
          selectedValue={data.city}
          onValueChange={(val) => updateField('city', val)}
          leftIcon={<MaterialCommunityIcons name="city" size={20} color={colors.textSecondary} />}
        />
      </View>

      <Input 
        label="Complete Address *" 
        placeholder="123 Main Street" 
        value={data.address} 
        onChangeText={(val) => updateField('address', val)} 
        leftIcon={<MaterialCommunityIcons name="map-marker-outline" size={20} color={colors.textSecondary} />}
      />
      <Input 
        label="Postal Code *" 
        placeholder="110001" 
        value={data.postalCode} 
        onChangeText={(val) => updateField('postalCode', val)} 
        leftIcon={<MaterialCommunityIcons name="mailbox" size={20} color={colors.textSecondary} />}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  sectionSubTitle: { ...typography.h4, color: colors.primaryDark, marginTop: 16, marginBottom: 12 },
  inputLabel: { ...typography.caption, color: colors.textPrimary, marginBottom: 8, fontWeight: '600' },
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
