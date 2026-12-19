import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { tap } from './haptics';
import { c, f } from './tokens';

interface Props {
  label: string;
  sub?: string;
  onPress: () => void;
  color?: string;
  edge?: string;
  textColor?: string;
}

const DEPTH = 6;

/** A button with a visible edge that physically presses down. */
export function ChunkyButton({ label, sub, onPress, color = c.marigold, edge = c.marigoldDeep, textColor = c.ink }: Props) {
  const down = useSharedValue(0);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: down.value * DEPTH }] }));
  const spring = { damping: 18, stiffness: 500 };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sub ? `${label}. ${sub}` : label}
      onPressIn={() => { down.set(withSpring(1, spring)); tap(); }}
      onPressOut={() => down.set(withSpring(0, spring))}
      onPress={onPress}
    >
      <View style={[styles.edge, { backgroundColor: edge }]}>
        <Animated.View style={[styles.face, { backgroundColor: color }, face]}>
          <Text style={[styles.label, { color: textColor }]}>{label}</Text>
          {sub ? <Text style={[styles.sub, { color: textColor }]}>{sub}</Text> : null}
        </Animated.View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  edge: { borderRadius: 20, paddingBottom: DEPTH },
  face: { borderRadius: 20, paddingVertical: 12, paddingHorizontal: 20, minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: f.heading, fontSize: 21, lineHeight: 27 },
  sub: { fontFamily: f.medium, fontSize: 14, lineHeight: 20 },
});
