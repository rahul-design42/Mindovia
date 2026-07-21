import React, { useState, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, Modal, Dimensions, TouchableWithoutFeedback } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, borderRadii } from '../../theme';

interface CustomDropdownProps {
  label: string;
  placeholder: string;
  items: { label: string; value: string }[];
  selectedValue: string;
  onValueChange: (value: string) => void;
  leftIcon?: React.ReactNode;
}

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export const CustomDropdown: React.FC<CustomDropdownProps> = ({ 
  label, 
  placeholder, 
  items, 
  selectedValue, 
  onValueChange,
  leftIcon 
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [dropdownTop, setDropdownTop] = useState(0);
  const [dropdownLeft, setDropdownLeft] = useState(0);
  const [dropdownWidth, setDropdownWidth] = useState(0);
  const buttonRef = useRef<View>(null);
  
  const selectedItem = items.find(item => item.value === selectedValue);

  const openDropdown = () => {
    buttonRef.current?.measure((_fx, _fy, width, height, px, py) => {
      // Calculate if we have enough space below, otherwise open upwards
      const spaceBelow = SCREEN_HEIGHT - (py + height);
      const dropdownHeight = 300;
      
      if (spaceBelow < dropdownHeight && py > dropdownHeight) {
        // Open upwards
        setDropdownTop(py - dropdownHeight);
      } else {
        // Open downwards
        setDropdownTop(py + height);
      }
      
      setDropdownLeft(px);
      setDropdownWidth(width);
      setIsOpen(true);
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      
      <TouchableOpacity 
        ref={buttonRef}
        style={[styles.inputContainer, isOpen && styles.inputContainerActive]} 
        onPress={openDropdown}
        activeOpacity={0.7}
      >
        {leftIcon && <View style={styles.iconContainer}>{leftIcon}</View>}
        <Text style={[styles.valueText, !selectedValue && styles.placeholderText]} numberOfLines={1}>
          {selectedItem ? selectedItem.label : placeholder}
        </Text>
        <MaterialCommunityIcons 
          name={isOpen ? "chevron-up" : "chevron-down"} 
          size={20} 
          color={colors.textSecondary} 
        />
      </TouchableOpacity>

      <Modal
        visible={isOpen}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsOpen(false)}
      >
        <TouchableWithoutFeedback onPress={() => setIsOpen(false)}>
          <View style={styles.modalOverlay}>
            <View 
              style={[
                styles.dropdownMenu, 
                { 
                  top: dropdownTop, 
                  left: dropdownLeft, 
                  width: dropdownWidth 
                }
              ]}
            >
              {items.length === 0 ? (
                <Text style={styles.noItemsText}>No options available</Text>
              ) : (
                <FlatList
                  data={items}
                  keyExtractor={(item, index) => item.value + index}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.scrollList}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={styles.dropdownItem}
                      onPress={() => {
                        onValueChange(item.value);
                        setIsOpen(false);
                      }}
                    >
                      <Text style={[styles.itemText, selectedValue === item.value && styles.itemTextSelected]}>
                        {item.label}
                      </Text>
                      {selectedValue === item.value && (
                        <MaterialCommunityIcons name="check" size={16} color={colors.primary} />
                      )}
                    </TouchableOpacity>
                  )}
                />
              )}
            </View>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
    zIndex: 1,
  },
  label: {
    ...typography.caption,
    color: colors.textPrimary,
    marginBottom: 8,
    fontWeight: '600',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadii.m,
    paddingHorizontal: 12,
    height: 48,
  },
  inputContainerActive: {
    borderColor: colors.primary,
  },
  iconContainer: {
    marginRight: 8,
  },
  valueText: {
    flex: 1,
    ...typography.body,
    color: colors.textPrimary,
  },
  placeholderText: {
    color: colors.textSecondary,
  },
  modalOverlay: {
    flex: 1,
  },
  dropdownMenu: {
    position: 'absolute',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadii.m,
    maxHeight: 300,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  scrollList: {
    padding: 8,
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: borderRadii.s,
  },
  itemText: {
    ...typography.body,
    color: colors.textPrimary,
  },
  itemTextSelected: {
    color: colors.primary,
    fontWeight: '600',
  },
  noItemsText: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
    padding: 16,
  }
});
