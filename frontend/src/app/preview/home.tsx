/**
 * DESIGN PREVIEW of the new student Home, version 2. Uses sample data and no backend.
 * Open at /preview/home. The live Home at (tabs)/index.tsx is unchanged.
 */
import { InstrumentSans_400Regular } from '@expo-google-fonts/instrument-sans/400Regular';
import { InstrumentSans_500Medium } from '@expo-google-fonts/instrument-sans/500Medium';
import { InstrumentSans_600SemiBold } from '@expo-google-fonts/instrument-sans/600SemiBold';
import { Mukta_600SemiBold } from '@expo-google-fonts/mukta/600SemiBold';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeOut, useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { tick } from '../../redesign/haptics';
import { Horizon } from '../../redesign/v2/Horizon';
import { Daily, Exams, Plan, ResumeCard, Subjects } from '../../redesign/v2/Sections';
import { history } from '../../redesign/v2/sampleData';
import { c, f, PAD, skies, skyForHour, SKY_ORDER, SkyName } from '../../redesign/v2/tokens';

const TABS = [
  { label: 'Home', icon: 'home-variant' },
  { label: 'Learn', icon: 'book-open-page-variant-outline' },
  { label: 'Messages', icon: 'message-outline' },
  { label: 'Profile', icon: 'account-outline' },
] as const;

const SKY_ICON = { dawn: 'weather-sunset-up', day: 'white-balance-sunny', dusk: 'weather-sunset-down', night: 'weather-night' } as const;

export default function HomePreview() {
  const [fontsReady, fontError] = useFonts({ InstrumentSans_400Regular, InstrumentSans_500Medium, InstrumentSans_600SemiBold, Mukta_600SemiBold });
  const insets = useSafeAreaInsets();
  const scroll = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useSharedValue(0);
  const [past, setPast] = useState(false); // scrolled beyond the sky
  const [width, setWidth] = useState(0); // measured, because the web build first renders on a server with no screen
  const [sky, setSky] = useState<SkyName>(() => skyForHour(new Date().getHours()));
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(t);
  }, [toast]);

  const onScroll = useAnimatedScrollHandler((e) => { scrollY.set(e.contentOffset.y); });
  useAnimatedReaction(() => scrollY.value > 330, (now, before) => { if (before !== null && now !== before) scheduleOnRN(setPast, now); });
  const bar = useAnimatedStyle(() => ({
    opacity: withTiming(scrollY.value > 330 ? 1 : 0, { duration: 160 }),
    transform: [{ translateY: withTiming(scrollY.value > 330 ? 0 : -12, { duration: 200 }) }],
  }));

  const notYet = (what: string) => setToast(`${what} isn’t part of this preview yet`);
  const ready = width > 0 && (fontsReady || !!fontError);

  return (
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style={past ? 'dark' : 'light'} />
      <View style={styles.phone} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {ready ? (
          <>
            <Animated.ScrollView ref={scroll} onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} bounces={false} overScrollMode="never" style={{ backgroundColor: c.surface }} contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}>
              <Horizon
                width={width}
                insetTop={insets.top + 10}
                sky={sky}
                scrollY={scrollY}
                header={
                  <View style={styles.header}>
                    <Text style={styles.hello}>Hi, Aarav</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Sky: ${sky}. Preview the next time of day`}
                      onPress={() => { tick(); setSky(SKY_ORDER[(SKY_ORDER.indexOf(sky) + 1) % SKY_ORDER.length]); }}
                      style={styles.round}
                    >
                      <MaterialCommunityIcons name={SKY_ICON[sky]} size={22} color={c.white} />
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel="Notifications, 3 new" onPress={() => notYet('The notifications screen')} style={styles.round}>
                      <MaterialCommunityIcons name="bell-outline" size={22} color={c.white} />
                      <View style={styles.dot} />
                    </Pressable>
                  </View>
                }
              />
              <View style={styles.body}>
                <ResumeCard onPress={() => notYet('The exam screen')} />
                <Plan />
                <Daily tone={skies[sky][0]} />
                <Subjects onPractise={notYet} />
                <Exams onOpen={notYet} />
              </View>
            </Animated.ScrollView>

            <Animated.View
              accessibilityElementsHidden={!past}
              importantForAccessibility={past ? 'auto' : 'no-hide-descendants'}
              style={[styles.bar, { paddingTop: insets.top + 8, pointerEvents: past ? 'auto' : 'none' }, bar]}
            >
              <Text style={styles.barText}>{history[history.length - 1].acc}% today</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Resume Mock 7" hitSlop={4} onPress={() => { tick(); notYet('The exam screen'); }} style={({ pressed }) => [styles.barButton, pressed && { opacity: 0.8 }]}>
                <Text style={styles.barButtonText}>Resume Mock 7</Text>
              </Pressable>
            </Animated.View>
            <LinearGradient pointerEvents="none" colors={['rgba(241,244,245,0)', c.surface]} locations={[0, 0.7]} style={[styles.fade, { height: insets.bottom + 116 }]} />

            {toast ? (
              <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(140)} style={[styles.toast, { bottom: insets.bottom + 92 }]} accessibilityLiveRegion="polite">
                <Text style={styles.toastText}>{toast}</Text>
              </Animated.View>
            ) : null}

            <View style={[styles.nav, { bottom: insets.bottom + 12 }]}>
              {TABS.map((t, i) => (
                <Pressable
                  key={t.label}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: i === 0 }}
                  accessibilityLabel={t.label}
                  onPress={() => { tick(); if (i) notYet(t.label); else scroll.current?.scrollTo({ y: 0, animated: true }); }}
                  style={[styles.tab, i === 0 && styles.tabOn]}
                >
                  <MaterialCommunityIcons name={t.icon} size={23} color={i === 0 ? c.ink : c.inkSoft} />
                  <Text style={[styles.tabText, i === 0 && { color: c.ink }]} maxFontSizeMultiplier={1.15}>{t.label}</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.ink, alignItems: 'center' },
  phone: { flex: 1, width: '100%', maxWidth: 480, overflow: 'hidden', backgroundColor: c.ink },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: PAD + 4 },
  hello: { flex: 1, fontFamily: f.semi, fontSize: 20, lineHeight: 26, letterSpacing: -0.3, color: c.white },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 11, right: 12, width: 9, height: 9, borderRadius: 5, backgroundColor: c.sun },
  body: { marginTop: -34, paddingHorizontal: PAD, gap: 34 },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: PAD + 4, paddingBottom: 10, backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.line },
  barText: { fontFamily: f.semi, fontSize: 18, lineHeight: 24, letterSpacing: -0.3, color: c.ink },
  barButton: { minHeight: 40, borderRadius: 13, backgroundColor: c.ink, paddingHorizontal: 16, justifyContent: 'center' },
  barButtonText: { fontFamily: f.semi, fontSize: 15, lineHeight: 21, color: c.white },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  toast: { position: 'absolute', left: PAD, right: PAD, backgroundColor: c.ink, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 18 },
  toastText: { fontFamily: f.medium, fontSize: 15, lineHeight: 21, color: c.white, textAlign: 'center' },
  nav: { position: 'absolute', left: PAD, right: PAD, flexDirection: 'row', backgroundColor: c.white, borderRadius: 26, padding: 6, borderWidth: 1, borderColor: c.line, shadowColor: '#0A1A24', shadowOpacity: 0.16, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 12 },
  tab: { flex: 1, minHeight: 54, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabOn: { backgroundColor: c.surface },
  tabText: { fontFamily: f.semi, fontSize: 12, lineHeight: 16, color: c.inkSoft },
});
