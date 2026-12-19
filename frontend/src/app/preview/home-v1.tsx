/**
 * DESIGN PREVIEW of the new student Home. Uses sample data and no backend.
 * First version, kept for comparison. Open at /preview/home-v1. The live Home at (tabs)/index.tsx is unchanged.
 */
import { AnekLatin_700Bold } from '@expo-google-fonts/anek-latin/700Bold';
import { AnekLatin_800ExtraBold } from '@expo-google-fonts/anek-latin/800ExtraBold';
import { Mukta_400Regular } from '@expo-google-fonts/mukta/400Regular';
import { Mukta_600SemiBold } from '@expo-google-fonts/mukta/600SemiBold';
import { Mukta_700Bold } from '@expo-google-fonts/mukta/700Bold';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BubbleSheet } from '../../redesign/BubbleSheet';
import { ChunkyButton } from '../../redesign/ChunkyButton';
import { DailyQuestion } from '../../redesign/DailyQuestion';
import { tick } from '../../redesign/haptics';
import { answeredToday, daily, goalTotal, SubjectKey, subjects } from '../../redesign/sampleData';
import { SubjectDeck } from '../../redesign/SubjectDeck';
import { ExamTickets, HomeworkStack } from '../../redesign/Tasks';
import { c, f, GUTTER } from '../../redesign/tokens';

const TABS = [
  { label: 'Home', icon: 'home-variant' },
  { label: 'Learn', icon: 'book-open-variant' },
  { label: 'Messages', icon: 'chat' },
  { label: 'Profile', icon: 'account' },
] as const;

const OVERLAP = 56;

export default function HomePreview() {
  const [fontsReady, fontError] = useFonts({ AnekLatin_700Bold, AnekLatin_800ExtraBold, Mukta_400Regular, Mukta_600SemiBold, Mukta_700Bold });
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0); // measured, because the web build first renders on a server with no screen
  const scroll = useRef<ScrollView>(null);
  const questionY = useRef(0);
  const [answered, setAnswered] = useState<SubjectKey[]>(answeredToday);
  const [selected, setSelected] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(t);
  }, [toast]);

  const ready = width > 0 && (fontsReady || !!fontError);

  const notYet = (what: string) => setToast(`${what} isn't part of this preview yet`);
  const left = goalTotal - answered.length;

  const onBubble = (i: number) => {
    if (i === answered.length) scroll.current?.scrollTo({ y: questionY.current - insets.top - 16, animated: true });
    else setSelected(selected === i ? null : i);
  };

  const note = selected === null
    ? `${left} to go. Tap the yellow bubble for the next one.`
    : answered[selected] ? `Question ${selected + 1} was ${subjects[answered[selected]].name}` : `Question ${selected + 1} is still empty`;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.phone} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {ready ? <>
        <ScrollView ref={scroll} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 96 + insets.bottom }} style={{ backgroundColor: c.mist }} overScrollMode="never" bounces={false}>
          <View style={[styles.hero, { paddingTop: insets.top + 14 }]}>
            <View style={styles.top}>
              <Text style={styles.hello}>Hi Aarav</Text>
              <View style={styles.streak} accessible accessibilityLabel="12 day streak">
                <MaterialCommunityIcons name="fire" size={20} color={c.ink} />
                <Text style={styles.streakText}>12 days</Text>
              </View>
            </View>
            <View style={styles.goal} accessible accessibilityLabel={`${answered.length} of ${goalTotal} questions done today`}>
              <Text style={styles.big} maxFontSizeMultiplier={1.1}>{answered.length}</Text>
              <Text style={styles.of} maxFontSizeMultiplier={1.2}>of {goalTotal}{'\n'}questions today</Text>
            </View>
            <BubbleSheet width={width - GUTTER * 2} total={goalTotal} answered={answered} selected={selected} onPress={onBubble} />
            <Text style={styles.note}>{note}</Text>
            <ChunkyButton label="Resume Mock 7" sub="Question 24 of 100, 1 h 12 min left" onPress={() => notYet('The exam screen')} />
          </View>

          <View style={styles.question} onLayout={(e) => { questionY.current = e.nativeEvent.layout.y; }}>
            <DailyQuestion
              goalText={`One more bubble filled: ${answered.length} of ${goalTotal}`}
              onAnswered={() => { setSelected(null); setAnswered((a) => [...a, daily.subject]); }}
              onReset={() => setAnswered(answeredToday)}
            />
          </View>

          <SubjectDeck screenWidth={width} onOpen={notYet} />

          <View style={styles.block}>
            <Text style={styles.title}>Coming up</Text>
            <ExamTickets onOpen={notYet} />
          </View>
          <View style={styles.block}>
            <Text style={styles.title}>Homework</Text>
            <Text style={styles.hint}>Tap the pile to see the next one</Text>
            <HomeworkStack />
          </View>
        </ScrollView>

        {toast ? (
          <Animated.View entering={FadeInDown.duration(180)} exiting={FadeOutDown.duration(150)} style={[styles.toast, { bottom: 92 + insets.bottom }]} accessibilityLiveRegion="polite">
            <Text style={styles.toastText}>{toast}</Text>
          </Animated.View>
        ) : null}

        <View style={[styles.tabs, { paddingBottom: insets.bottom + 8 }]}>
          {TABS.map((t, i) => (
            <Pressable key={t.label} accessibilityRole="tab" accessibilityState={{ selected: i === 0 }} accessibilityLabel={t.label} style={styles.tab} onPress={() => { tick(); if (i) notYet(t.label); else scroll.current?.scrollTo({ y: 0, animated: true }); }}>
              <View style={[styles.tabBubble, i === 0 && styles.tabOn]}>
                <MaterialCommunityIcons name={t.icon} size={23} color={i === 0 ? c.white : c.inkSoft} />
              </View>
              <Text style={[styles.tabLabel, i === 0 && { color: c.cobalt }]} maxFontSizeMultiplier={1.2}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
        </> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.cobaltDeep, alignItems: 'center' },
  phone: { flex: 1, width: '100%', maxWidth: 480, overflow: 'hidden', backgroundColor: c.cobalt },
  hero: { backgroundColor: c.cobalt, paddingHorizontal: GUTTER, paddingBottom: OVERLAP + 28 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hello: { fontFamily: f.heading, fontSize: 22, lineHeight: 28, color: c.white },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.marigold, borderRadius: 99, paddingLeft: 10, paddingRight: 14, height: 36 },
  streakText: { fontFamily: f.bold, fontSize: 16, lineHeight: 22, color: c.ink },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4, marginBottom: 4 },
  big: { fontFamily: f.display, fontSize: 104, lineHeight: 112, color: c.white, letterSpacing: -3 },
  of: { fontFamily: f.heading, fontSize: 24, lineHeight: 29, color: c.white },
  note: { fontFamily: f.medium, fontSize: 16, lineHeight: 23, color: c.onCobalt, marginTop: 12, marginBottom: 16 },
  question: { marginTop: -OVERLAP, marginHorizontal: GUTTER, marginBottom: 32 },
  block: { paddingHorizontal: GUTTER, paddingTop: 32 },
  title: { fontFamily: f.display, fontSize: 32, lineHeight: 38, color: c.ink, marginBottom: 10 },
  hint: { fontFamily: f.medium, fontSize: 16, lineHeight: 22, color: c.inkSoft, marginTop: -8, marginBottom: 14 },
  toast: { position: 'absolute', left: GUTTER, right: GUTTER, backgroundColor: c.ink, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 18 },
  toastText: { fontFamily: f.medium, fontSize: 16, lineHeight: 22, color: c.white, textAlign: 'center' },
  tabs: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', backgroundColor: c.white, paddingTop: 8, borderTopLeftRadius: 26, borderTopRightRadius: 26, shadowColor: c.ink, shadowOpacity: 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: -4 }, elevation: 12 },
  tab: { flex: 1, alignItems: 'center', minHeight: 56 },
  tabBubble: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: c.cobalt },
  tabLabel: { fontFamily: f.bold, fontSize: 13, lineHeight: 18, color: c.inkSoft },
});
