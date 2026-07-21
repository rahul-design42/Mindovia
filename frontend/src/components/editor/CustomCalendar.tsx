import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, shadows } from '../../theme';

interface CustomCalendarProps {
  value: Date | null;
  onChange: (date: Date) => void;
  minimumDate?: Date;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export const CustomCalendar: React.FC<CustomCalendarProps> = ({ value, onChange, minimumDate }) => {
  const defaultDate = new Date();
  const [currentMonth, setCurrentMonth] = useState(value ? value.getMonth() : defaultDate.getMonth());
  const [currentYear, setCurrentYear] = useState(value ? value.getFullYear() : defaultDate.getFullYear());

  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
  // Adjust so Monday is 0, Sunday is 6
  const startOffset = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;

  const handlePrevYear = () => {
    setCurrentYear(prev => prev - 1);
  };

  const handleNextYear = () => {
    setCurrentYear(prev => prev + 1);
  };

  const isDateDisabled = (day: number) => {
    if (!minimumDate) return false;
    const dateToCheck = new Date(currentYear, currentMonth, day);
    const minDateOnly = new Date(minimumDate.getFullYear(), minimumDate.getMonth(), minimumDate.getDate());
    return dateToCheck < minDateOnly;
  };

  const isSelectedDate = (day: number) => {
    if (!value) return false;
    return value.getDate() === day && value.getMonth() === currentMonth && value.getFullYear() === currentYear;
  };

  const renderDays = () => {
    const days = [];
    // Empty cells for days before the 1st
    for (let i = 0; i < startOffset; i++) {
      days.push(<View key={`empty-${i}`} style={styles.dayCell} />);
    }

    for (let i = 1; i <= daysInMonth; i++) {
      const disabled = isDateDisabled(i);
      const selected = isSelectedDate(i);
      
      days.push(
        <TouchableOpacity
          key={`day-${i}`}
          style={[
            styles.dayCell,
            selected && styles.selectedDayCell
          ]}
          disabled={disabled}
          onPress={() => {
            const newDate = value ? new Date(value) : new Date();
            newDate.setFullYear(currentYear, currentMonth, i);
            onChange(newDate);
          }}
        >
          <Text style={[
            styles.dayText,
            disabled && styles.disabledDayText,
            selected && styles.selectedDayText
          ]}>
            {i}
          </Text>
        </TouchableOpacity>
      );
    }
    return days;
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        {/* Header */}
        <View style={styles.headerRow}>
          <Text style={styles.monthYearText}>
            {MONTHS[currentMonth]} {currentYear}
          </Text>
          <View style={styles.navArrows}>
            <TouchableOpacity style={styles.arrowBtn} onPress={handlePrevYear}>
              <MaterialCommunityIcons name="chevron-left" size={24} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.arrowBtn} onPress={handleNextYear}>
              <MaterialCommunityIcons name="chevron-right" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.divider} />

        {/* Days of week */}
        <View style={styles.weekDaysRow}>
          {DAYS.map(day => (
            <View key={day} style={styles.dayCell}>
              <Text style={styles.weekDayText}>{day}</Text>
            </View>
          ))}
        </View>

        {/* Calendar Grid */}
        <View style={styles.daysGrid}>
          {renderDays()}
        </View>
      </View>

      {/* Months indicator at bottom */}
      <View style={styles.monthsIndicatorWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.monthsScroll}>
          {MONTHS.map((m, idx) => {
            const isSelectedMonth = idx === currentMonth;
            return (
              <TouchableOpacity 
                key={m} 
                style={styles.monthIndicatorCol}
                onPress={() => setCurrentMonth(idx)}
              >
                <Text style={[styles.monthIndicatorText, isSelectedMonth && styles.selectedMonthIndicatorText]}>
                  {m}
                </Text>
                <View style={[styles.monthDot, isSelectedMonth && styles.selectedMonthDot]} />
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: 12,
  },
  card: {
    backgroundColor: '#f8f9fc',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    ...shadows.medium,
    elevation: 4,
    shadowColor: '#d0d5e0',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  monthYearText: {
    ...typography.h4,
    fontWeight: '800',
    color: '#1a1f36',
  },
  navArrows: {
    flexDirection: 'row',
    gap: 8,
  },
  arrowBtn: {
    backgroundColor: '#4a90e2',
    width: 36,
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: '#e6e9f0',
    marginBottom: 16,
    width: '100%',
  },
  weekDaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  weekDayText: {
    fontWeight: '700',
    color: '#1a1f36',
    fontSize: 16,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
  },
  dayCell: {
    width: '14.28%', // 100 / 7
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  dayText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#4f566b',
  },
  disabledDayText: {
    color: '#c0c6d4',
  },
  selectedDayCell: {
    backgroundColor: '#4a90e2',
    borderRadius: 8,
  },
  selectedDayText: {
    color: '#fff',
    fontWeight: '700',
  },
  monthsIndicatorWrapper: {
    marginTop: 24,
    width: '100%',
    alignItems: 'center',
  },
  monthsScroll: {
    paddingHorizontal: 8,
    gap: 16,
    alignItems: 'center',
  },
  monthIndicatorCol: {
    alignItems: 'center',
    gap: 8,
  },
  monthIndicatorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#a0aabf',
  },
  selectedMonthIndicatorText: {
    color: '#1a1f36',
    fontWeight: '700',
  },
  monthDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#e6e9f0',
    backgroundColor: 'transparent',
  },
  selectedMonthDot: {
    borderColor: '#4a90e2',
    backgroundColor: '#4a90e2',
  }
});
