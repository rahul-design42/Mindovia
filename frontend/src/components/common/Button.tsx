import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator, ViewStyle, TextStyle } from 'react-native';
import { colors, typography, borderRadii } from '../../theme';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'text';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  style,
  textStyle,
}) => {
  const getBackgroundStyle = () => {
    switch (variant) {
      case 'primary': return { backgroundColor: colors.activeState };
      case 'secondary': return { backgroundColor: colors.lightSurface };
      case 'outline': return { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.border };
      case 'text': return { backgroundColor: 'transparent' };
    }
  };

  const getTextStyle = () => {
    switch (variant) {
      case 'primary': return { color: colors.textLight };
      case 'secondary': return { color: colors.primary };
      case 'outline': return { color: colors.primary };
      case 'text': return { color: colors.primary };
    }
  };

  return (
    <TouchableOpacity
      style={[
        styles.container,
        getBackgroundStyle(),
        (disabled || loading) && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? colors.textLight : colors.primary} />
      ) : (
        <Text style={[styles.text, getTextStyle(), textStyle]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    height: 52,
    borderRadius: borderRadii.l,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  text: {
    ...typography.button,
  },
  disabled: {
    opacity: 0.6,
  },
});
