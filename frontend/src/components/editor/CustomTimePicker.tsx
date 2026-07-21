import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput } from 'react-native';
import { colors, typography, shadows } from '../../theme';
import { MaterialCommunityIcons } from '@expo/vector-icons';

interface CustomTimePickerProps {
  value: Date;
  onChange: (date: Date) => void;
  onCancel: () => void;
  onConfirm: () => void;
  minimumDate?: Date;
}

export const CustomTimePicker: React.FC<CustomTimePickerProps> = ({ value, onChange, onCancel, onConfirm, minimumDate }) => {
  const [hour, setHour] = useState(
    (value.getHours() % 12 || 12).toString()
  );
  const [minute, setMinute] = useState(
    value.getMinutes().toString().padStart(2, '0')
  );
  const [isPM, setIsPM] = useState(value.getHours() >= 12);
  const [focusedField, setFocusedField] = useState<'hour' | 'minute'>('hour');

  const hourRef = useRef<TextInput>(null);
  const minuteRef = useRef<TextInput>(null);

  // Sync internal state if value prop changes
  useEffect(() => {
    setHour((value.getHours() % 12 || 12).toString());
    setMinute(value.getMinutes().toString().padStart(2, '0'));
    setIsPM(value.getHours() >= 12);
  }, [value]);

  const handleHourChange = (text: string) => {
    const numeric = text.replace(/[^0-9]/g, '');
    let val = parseInt(numeric, 10);
    
    if (isNaN(val)) {
      setHour('');
      return;
    }

    if (val > 12) val = 12;
    setHour(val.toString());
    
    if (val > 1) {
      minuteRef.current?.focus();
    }
  };

  const handleMinuteChange = (text: string) => {
    const numeric = text.replace(/[^0-9]/g, '');
    let val = parseInt(numeric, 10);
    
    if (isNaN(val)) {
      setMinute('');
      return;
    }

    if (val > 59) val = 59;
    
    // We don't auto-pad while typing unless they blur or we want to force it
    setMinute(numeric.length > 2 ? numeric.slice(0,2) : numeric);
  };

  const handleMinuteBlur = () => {
    let val = parseInt(minute, 10);
    if (isNaN(val)) val = 0;
    const formatted = val.toString().padStart(2, '0');
    setMinute(formatted);
  };

  const handleHourBlur = () => {
    let val = parseInt(hour, 10);
    if (isNaN(val) || val === 0) val = 12;
    setHour(val.toString());
  };

  const toggleAMPM = (pm: boolean) => {
    setIsPM(pm);
  };

  const handleConfirm = () => {
    let hNum = parseInt(hour, 10);
    let mNum = parseInt(minute, 10);
    if (isNaN(hNum) || hNum === 0) hNum = 12;
    if (isNaN(mNum)) mNum = 0;

    let militaryHour = hNum;
    if (isPM && hNum !== 12) militaryHour += 12;
    else if (!isPM && hNum === 12) militaryHour = 0;

    const newDate = new Date(value);
    newDate.setHours(militaryHour, mNum, 0, 0);

    if (minimumDate && newDate < minimumDate) {
      onChange(newDate < minimumDate ? minimumDate : newDate);
    } else {
      onChange(newDate);
    }
    onConfirm();
  };

  const activeColor = '#6200ea'; // Purple/Blue tone from the image
  const inactiveBg = '#e0e0e0';

  return (
    <View style={styles.container}>
      <Text style={styles.title}>ENTER TIME</Text>
      
      <View style={styles.inputRow}>
        <View style={styles.inputCol}>
          <View style={[
            styles.inputBox, 
            focusedField === 'hour' ? { borderColor: activeColor, borderWidth: 2, backgroundColor: '#fff' } : { backgroundColor: inactiveBg }
          ]}>
            <TextInput
              ref={hourRef}
              style={[styles.textInput, { color: focusedField === 'hour' ? activeColor : '#000' }]}
              value={hour}
              onChangeText={handleHourChange}
              onFocus={() => setFocusedField('hour')}
              onBlur={handleHourBlur}
              keyboardType="number-pad"
              maxLength={2}
              selectTextOnFocus
            />
          </View>
          <Text style={styles.subLabel}>Hour</Text>
        </View>

        <Text style={styles.colon}>:</Text>

        <View style={styles.inputCol}>
          <View style={[
            styles.inputBox, 
            focusedField === 'minute' ? { borderColor: activeColor, borderWidth: 2, backgroundColor: '#fff' } : { backgroundColor: inactiveBg }
          ]}>
            <TextInput
              ref={minuteRef}
              style={[styles.textInput, { color: focusedField === 'minute' ? activeColor : '#000' }]}
              value={minute}
              onChangeText={handleMinuteChange}
              onFocus={() => setFocusedField('minute')}
              onBlur={handleMinuteBlur}
              keyboardType="number-pad"
              maxLength={2}
              selectTextOnFocus
            />
          </View>
          <Text style={styles.subLabel}>Minute</Text>
        </View>

        <View style={styles.ampmContainer}>
          <TouchableOpacity 
            style={[styles.ampmBox, !isPM ? styles.ampmBoxActive : styles.ampmBoxInactive, { borderBottomWidth: 1, borderColor: '#ccc' }]} 
            onPress={() => toggleAMPM(false)}
          >
            <Text style={!isPM ? styles.ampmTextActive : styles.ampmTextInactive}>AM</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.ampmBox, isPM ? styles.ampmBoxActive : styles.ampmBoxInactive]} 
            onPress={() => toggleAMPM(true)}
          >
            <Text style={isPM ? styles.ampmTextActive : styles.ampmTextInactive}>PM</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.actionRow}>
        <MaterialCommunityIcons name="clock-outline" size={24} color="#666" />
        <View style={styles.btnRow}>
          <TouchableOpacity onPress={onCancel} style={styles.btn}>
            <Text style={styles.btnText}>CANCEL</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleConfirm} style={styles.btn}>
            <Text style={styles.btnText}>OK</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    padding: 24,
    borderRadius: 8,
    width: 320,
    alignSelf: 'center',
    ...shadows.medium,
  },
  title: {
    fontSize: 12,
    fontWeight: '700',
    color: '#666',
    letterSpacing: 1,
    marginBottom: 24,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  inputCol: {
    alignItems: 'flex-start',
  },
  inputBox: {
    width: 80,
    height: 70,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textInput: {
    fontSize: 48,
    fontWeight: '400',
    textAlign: 'center',
    textAlignVertical: 'center',
    width: '100%',
    height: '100%',
    padding: 0,
    includeFontPadding: false,
  },
  subLabel: {
    marginTop: 8,
    fontSize: 12,
    color: '#666',
  },
  colon: {
    fontSize: 48,
    fontWeight: '400',
    color: '#000',
    marginHorizontal: 8,
    marginTop: -20,
  },
  ampmContainer: {
    marginLeft: 16,
    width: 50,
    height: 70,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ccc',
    overflow: 'hidden',
    marginTop: -28,
  },
  ampmBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ampmBoxActive: {
    backgroundColor: '#e8eaf6', // Light indigo/purple
  },
  ampmBoxInactive: {
    backgroundColor: '#fff',
  },
  ampmTextActive: {
    color: '#6200ea',
    fontWeight: '700',
    fontSize: 14,
  },
  ampmTextInactive: {
    color: '#666',
    fontWeight: '500',
    fontSize: 14,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 16,
  },
  btn: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  btnText: {
    color: '#6200ea',
    fontWeight: '700',
    fontSize: 14,
    letterSpacing: 0.5,
  }
});
